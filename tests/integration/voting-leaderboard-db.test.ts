import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { LeaderboardSnapshotModel } from "@/models/leaderboard-snapshot.model";
import { PointLedgerModel } from "@/models/point-ledger.model";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { RoastModel } from "@/models/roast.model";
import { SeasonModel } from "@/models/season.model";
import { UserBlockModel } from "@/models/user-block.model";
import { UserModel } from "@/models/user.model";
import { VoteModel } from "@/models/vote.model";
import { pointLedgerRepository } from "@/repositories/point-ledger.repository";
import { profileRepository } from "@/repositories/profile.repository";
import { seasonRepository } from "@/repositories/season.repository";
import { registerUser } from "@/services/auth.service";
import { getArenaFeed } from "@/services/arena.service";
import {
  getLeaderboard,
  saveSeasonSnapshot,
} from "@/services/leaderboard.service";
import { castVote } from "@/services/vote.service";

let mongoServer: MongoMemoryServer | null = null;

describe("Voting, PointLedger & Leaderboard MongoDB Integration", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "integration-test-secret-123456";

    await connectMongoose();
    await Promise.all([
      UserModel.syncIndexes(),
      ProfileModel.syncIndexes(),
      RateLimitModel.syncIndexes(),
      RoastModel.syncIndexes(),
      UserBlockModel.syncIndexes(),
      VoteModel.syncIndexes(),
      PointLedgerModel.syncIndexes(),
      SeasonModel.syncIndexes(),
      LeaderboardSnapshotModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      ProfileModel.deleteMany({}),
      RateLimitModel.deleteMany({}),
      RoastModel.deleteMany({}),
      UserBlockModel.deleteMany({}),
      VoteModel.deleteMany({}),
      PointLedgerModel.deleteMany({}),
      SeasonModel.deleteMany({}),
      LeaderboardSnapshotModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("prevents self-voting, rejects concurrent duplicate votes atomically, and floors points at zero", async () => {
    const author = await registerUser({
      email: "authorv@example.com",
      username: "VoteAuthor",
      password: "Password123",
    });
    const voterA = await registerUser({
      email: "votera@example.com",
      username: "VoterA",
      password: "Password123",
    });
    const voterB = await registerUser({
      email: "voterb@example.com",
      username: "VoterB",
      password: "Password123",
    });

    const roast = await RoastModel.create({
      authorId: new mongoose.Types.ObjectId(author.user.id),
      content: "Public roast ready for community fire or trash.",
      intensity: "savage",
      style: "savage",
      visibility: "public",
      moderationStatus: "active",
    });

    // Self-vote rejected
    await expect(
      castVote(author.user.id, {
        targetType: "roast",
        targetId: roast._id.toString(),
        reaction: "fire",
      })
    ).rejects.toThrow(/own roast/i);

    // Trash vote from 0 points keeps profile floored at 0
    await castVote(voterA.user.id, {
      targetType: "roast",
      targetId: roast._id.toString(),
      reaction: "trash",
    });

    const authorAfterTrash = await profileRepository.findByUserId(
      author.user.id
    );
    expect(authorAfterTrash?.stats.allTimePoints).toBe(0);
    expect(authorAfterTrash?.stats.seasonPoints).toBe(0);

    // Concurrent duplicate votes from voterB -> strictly 1 succeeds, 2 fail
    const concurrentResults = await Promise.allSettled([
      castVote(voterB.user.id, {
        targetType: "roast",
        targetId: roast._id.toString(),
        reaction: "fire",
      }),
      castVote(voterB.user.id, {
        targetType: "roast",
        targetId: roast._id.toString(),
        reaction: "mid",
      }),
      castVote(voterB.user.id, {
        targetType: "roast",
        targetId: roast._id.toString(),
        reaction: "trash",
      }),
    ]);

    const fulfilled = concurrentResults.filter(
      (r) => r.status === "fulfilled"
    );
    const rejected = concurrentResults.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);

    const updatedRoast = await RoastModel.findById(roast._id).lean();
    expect(updatedRoast?.voteCounts?.total).toBe(2);

    const votesCount = await VoteModel.countDocuments({
      voterId: voterB.user.id,
      targetId: roast._id,
    });
    expect(votesCount).toBe(1);

    // Verify viewerReaction hydration in arena feed
    const arenaFeed = await getArenaFeed({
      sort: "recent",
      limit: 10,
      viewerUserId: voterA.user.id,
    });
    expect(arenaFeed.items[0]?.viewerReaction).toBe("trash");
  });

  it("enforces PointLedger idempotency, unlocks crowd_pleaser at 25 Fire votes, and ranks All-Time & Seasonal leaderboards", async () => {
    const u1 = await registerUser({
      email: "leader1@example.com",
      username: "LeaderOne",
      password: "Password123",
    });
    const u2 = await registerUser({
      email: "leader2@example.com",
      username: "LeaderTwo",
      password: "Password123",
    });
    const suspended = await registerUser({
      email: "banned@example.com",
      username: "BannedUser",
      password: "Password123",
    });
    await UserModel.updateOne(
      { _id: suspended.user.id },
      { $set: { status: "suspended" } }
    );

    const season = await seasonRepository.getOrEnsureActiveSeason();
    const fakeVoteId = new mongoose.Types.ObjectId().toString();

    const firstLedger = await pointLedgerRepository.recordEntry({
      userId: u1.user.id,
      seasonId: season.id,
      delta: 10,
      reason: "vote_received_fire",
      sourceType: "vote",
      sourceId: fakeVoteId,
      idempotencyKey: `vote:${fakeVoteId}`,
    });
    const dupLedger = await pointLedgerRepository.recordEntry({
      userId: u1.user.id,
      seasonId: season.id,
      delta: 10,
      reason: "vote_received_fire",
      sourceType: "vote",
      sourceId: fakeVoteId,
      idempotencyKey: `vote:${fakeVoteId}`,
    });
    expect(firstLedger.inserted).toBe(true);
    expect(dupLedger.inserted).toBe(false);

    // Boost u1 and u2 points & verify rank progression
    await profileRepository.applyPointsDelta({
      userId: u1.user.id,
      allTimeDelta: 120,
      seasonDelta: 120,
    });
    await pointLedgerRepository.recordEntry({
      userId: u1.user.id,
      seasonId: season.id,
      delta: 110,
      reason: "battle_win",
      sourceType: "battle",
      sourceId: new mongoose.Types.ObjectId().toString(),
      idempotencyKey: "battle:test:u1",
    });

    await profileRepository.applyPointsDelta({
      userId: u2.user.id,
      allTimeDelta: 350,
      seasonDelta: 50,
    });
    await pointLedgerRepository.recordEntry({
      userId: u2.user.id,
      seasonId: season.id,
      delta: 50,
      reason: "battle_win",
      sourceType: "battle",
      sourceId: new mongoose.Types.ObjectId().toString(),
      idempotencyKey: "battle:test:u2",
    });

    // Suspended user with high points must NOT appear on public leaderboards
    await profileRepository.applyPointsDelta({
      userId: suspended.user.id,
      allTimeDelta: 9999,
      seasonDelta: 9999,
    });

    const u1Profile = await profileRepository.findByUserId(u1.user.id);
    const u2Profile = await profileRepository.findByUserId(u2.user.id);
    expect(u1Profile?.rankTier).toBe("Spark");
    expect(u2Profile?.rankTier).toBe("Ember");

    const allTime = await getLeaderboard({
      scope: "all_time",
      page: 1,
      limit: 10,
    });
    expect(allTime.entries.map((e) => e.username)).toEqual([
      "LeaderTwo",
      "LeaderOne",
    ]);

    const seasonal = await getLeaderboard({
      scope: "season",
      page: 1,
      limit: 10,
    });
    expect(seasonal.entries.map((e) => e.username)).toEqual([
      "LeaderOne",
      "LeaderTwo",
    ]);
    expect(seasonal.entries[0]?.points).toBe(120);

    // Snapshot & completed season fallback
    const snapped = await saveSeasonSnapshot(season.id, "final");
    expect(snapped).toBe(2);
    await SeasonModel.updateOne(
      { _id: season.id },
      { $set: { status: "completed" } }
    );
    const archived = await getLeaderboard({
      scope: "season",
      seasonSlug: season.slug,
      page: 1,
      limit: 10,
    });
    expect(archived.entries[0]?.username).toBe("LeaderOne");

    // Verify crowd_pleaser unlocks on 25th Fire vote
    const hotRoast = await RoastModel.create({
      authorId: new mongoose.Types.ObjectId(u1.user.id),
      content: "Roast sitting at 24 fire votes ready for crowd_pleaser.",
      intensity: "nuclear",
      style: "savage",
      visibility: "public",
      moderationStatus: "active",
      voteCounts: { fire: 24, mid: 0, trash: 0, total: 24 },
      score: 72,
    });

    await castVote(u2.user.id, {
      targetType: "roast",
      targetId: hotRoast._id.toString(),
      reaction: "fire",
    });

    const u1After25 = await profileRepository.findByUserId(u1.user.id);
    expect(u1After25?.badges).toContain("crowd_pleaser");
  });
});
