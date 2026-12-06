import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { BattleParticipantModel } from "@/models/battle-participant.model";
import { BattleModel } from "@/models/battle.model";
import { PointLedgerModel } from "@/models/point-ledger.model";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { SeasonModel } from "@/models/season.model";
import { UserBlockModel } from "@/models/user-block.model";
import { UserModel } from "@/models/user.model";
import { VoteModel } from "@/models/vote.model";
import { BATTLE_BADGES, BATTLE_SCORING } from "@/lib/scoring";
import { profileRepository } from "@/repositories/profile.repository";
import { registerUser } from "@/services/auth.service";
import {
  createBattle,
  finalizeBattle,
  getBattleDetail,
  respondToBattle,
  submitBattleBio,
} from "@/services/battle.service";
import { blockTargetUser } from "@/services/moderation.service";
import { castVote } from "@/services/vote.service";

const { generateBattleMock } = vi.hoisted(() => ({
  generateBattleMock: vi.fn(),
}));

vi.mock("@/lib/ai/openrouter", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/openrouter")>(
    "@/lib/ai/openrouter"
  );
  return {
    ...actual,
    generateBattleRoastsFromOpenRouter: generateBattleMock,
  };
});

let mongoServer: MongoMemoryServer | null = null;

describe("Phase 6 1v1 Battles, AI Generation, Voting & Atomic Finalization", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "battle-integration-secret-123456";

    await connectMongoose();
    await Promise.all([
      UserModel.syncIndexes(),
      ProfileModel.syncIndexes(),
      RateLimitModel.syncIndexes(),
      UserBlockModel.syncIndexes(),
      SeasonModel.syncIndexes(),
      VoteModel.syncIndexes(),
      PointLedgerModel.syncIndexes(),
      BattleModel.syncIndexes(),
      BattleParticipantModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    generateBattleMock.mockResolvedValue({
      pair: {
        challengerRoast: {
          angle: "Observational",
          content: "Your git commit history reads like a live panic attack.",
        },
        opponentRoast: {
          angle: "Plot Twist",
          content: "Even your rubber duck asked to transfer to another desk.",
        },
      },
      modelUsed: "openai/gpt-4o-mini",
      latencyMs: 180,
      tokenUsage: { promptTokens: 120, completionTokens: 60, totalTokens: 180 },
    });

    await Promise.all([
      UserModel.deleteMany({}),
      ProfileModel.deleteMany({}),
      RateLimitModel.deleteMany({}),
      UserBlockModel.deleteMany({}),
      SeasonModel.deleteMany({}),
      VoteModel.deleteMany({}),
      PointLedgerModel.deleteMany({}),
      BattleModel.deleteMany({}),
      BattleParticipantModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("enforces privacy, block rules, and friend decline flow", async () => {
    const alice = await registerUser({
      email: "alice@battle.test",
      password: "Password123!",
      username: "alice_b",
      displayName: "Alice B",
    });
    const bob = await registerUser({
      email: "bob@battle.test",
      password: "Password123!",
      username: "bob_b",
      displayName: "Bob B",
    });

    await profileRepository.updateByUserId(bob.user.id, {
      displayName: "Bob B",
      bio: "",
      roastPreference: "savage",
      privacy: {
        profileVisibility: "public",
        allowRandomBattles: false,
        allowFriendChallenges: false,
        showBattleHistory: true,
      },
    });

    await expect(
      createBattle(alice.user.id, {
        mode: "1v1_friend",
        opponentUsername: "bob_b",
        topicOrPrompt: "Who is worse at standups?",
        style: "savage",
        intensity: "savage",
        votingDurationHours: 24,
      })
    ).rejects.toMatchObject({ code: "CHALLENGE_DISABLED" });

    // Random match must NOT pick Bob because Bob opted out -> falls back to open lobby
    const openRandom = await createBattle(alice.user.id, {
      mode: "1v1_random",
      topicOrPrompt: "Random showdown",
      style: "mild",
      intensity: "medium",
      votingDurationHours: 24,
    });
    expect(openRandom.opponentId).toBeNull();
    expect(openRandom.status).toBe("pending_acceptance");

    // Re-enable friend challenges on Bob, create & decline
    await profileRepository.updateByUserId(bob.user.id, {
      displayName: "Bob B",
      bio: "",
      roastPreference: "savage",
      privacy: {
        profileVisibility: "public",
        allowRandomBattles: false,
        allowFriendChallenges: true,
        showBattleHistory: true,
      },
    });

    const invite = await createBattle(alice.user.id, {
      mode: "1v1_friend",
      opponentUsername: "bob_b",
      topicOrPrompt: "Late night deploys",
      style: "savage",
      intensity: "savage",
      votingDurationHours: 24,
    });

    const declined = await respondToBattle(bob.user.id, invite.id, {
      action: "decline",
    });
    expect(declined.status).toBe("declined");

    await expect(
      submitBattleBio(alice.user.id, invite.id, { useProfileInfo: true })
    ).rejects.toMatchObject({ code: "INVALID_BATTLE_STATE" });

    // Blocking forbids future challenges
    await blockTargetUser(alice.user.id, bob.user.id);
    await expect(
      createBattle(alice.user.id, {
        mode: "1v1_friend",
        opponentUsername: "bob_b",
        topicOrPrompt: "Blocked attempt",
        style: "savage",
        intensity: "savage",
        votingDurationHours: 24,
      })
    ).rejects.toMatchObject({ code: "BLOCKED_INTERACTION" });
  });

  it("runs complete 1v1 flow: invite code, AI generation, vote locking, and atomic finalization", async () => {
    const alice = await registerUser({
      email: "a2@battle.test",
      password: "Password123!",
      username: "alpha_b",
      displayName: "Alpha",
    });
    const bob = await registerUser({
      email: "b2@battle.test",
      password: "Password123!",
      username: "bravo_b",
      displayName: "Bravo",
    });
    const voter1 = await registerUser({
      email: "v1@battle.test",
      password: "Password123!",
      username: "judge_one",
      displayName: "Judge One",
    });
    const voter2 = await registerUser({
      email: "v2@battle.test",
      password: "Password123!",
      username: "judge_two",
      displayName: "Judge Two",
    });

    // 1. Create open invite-code friend battle
    const created = await createBattle(alice.user.id, {
      mode: "1v1_friend",
      topicOrPrompt: "Who survives AI criticism?",
      style: "savage",
      intensity: "nuclear",
      votingDurationHours: 24,
    });
    expect(created.inviteCode).toBeTruthy();

    // Wrong invite code rejected
    await expect(
      respondToBattle(bob.user.id, created.id, {
        action: "accept",
        inviteCode: "WRONGCODE",
      })
    ).rejects.toMatchObject({ code: "INVALID_INVITE_CODE" });

    // Valid invite code joins & transitions to awaiting_submissions
    const accepted = await respondToBattle(bob.user.id, created.id, {
      action: "accept",
      inviteCode: created.inviteCode!,
    });
    expect(accepted.status).toBe("awaiting_submissions");
    expect(accepted.opponentId).toBe(bob.user.id);

    // 2. First submission keeps battle in awaiting_submissions
    const afterAliceSubmit = await submitBattleBio(alice.user.id, created.id, {
      bio: "I push straight to main with confidence.",
      useProfileInfo: true,
    });
    expect(afterAliceSubmit.status).toBe("awaiting_submissions");
    expect(generateBattleMock).not.toHaveBeenCalled();

    // 3. Second submission triggers AI roast generation -> voting_open
    const afterBobSubmit = await submitBattleBio(bob.user.id, created.id, {
      bio: "I name every variable temp2.",
      useProfileInfo: true,
    });
    expect(generateBattleMock).toHaveBeenCalledTimes(1);
    expect(afterBobSubmit.status).toBe("voting_open");
    expect(afterBobSubmit.votingEndsAt).toBeTruthy();
    expect(
      afterBobSubmit.participants.every(
        (p) => Boolean(p.roastContent) && Boolean(p.roastAngle)
      )
    ).toBe(true);

    // 4. Participant self-vote rejected
    await expect(
      castVote(alice.user.id, {
        targetType: "battle",
        targetId: created.id,
        votedParticipantUserId: alice.user.id,
        reaction: "fire",
      })
    ).rejects.toMatchObject({ code: "SELF_VOTE_NOT_ALLOWED" });

    // 5. Community votes + duplicate rejection
    await castVote(voter1.user.id, {
      targetType: "battle",
      targetId: created.id,
      votedParticipantUserId: alice.user.id,
      reaction: "fire", // +3
    });
    await expect(
      castVote(voter1.user.id, {
        targetType: "battle",
        targetId: created.id,
        votedParticipantUserId: bob.user.id,
        reaction: "fire",
      })
    ).rejects.toMatchObject({ code: "DUPLICATE_VOTE" });

    await castVote(voter2.user.id, {
      targetType: "battle",
      targetId: created.id,
      votedParticipantUserId: bob.user.id,
      reaction: "mid", // +1
    });

    // Cannot finalize before votingEndsAt expires
    await expect(finalizeBattle(created.id)).rejects.toMatchObject({
      code: "VOTING_STILL_OPEN",
    });

    // Simulate 24h voting deadline passing
    await BattleModel.findByIdAndUpdate(created.id, {
      $set: { votingEndsAt: new Date(Date.now() - 10_000) },
    });

    // Concurrent finalization calls must only award points once
    const race = await Promise.allSettled([
      finalizeBattle(created.id),
      finalizeBattle(created.id),
      finalizeBattle(created.id),
      finalizeBattle(created.id),
    ]);

    const fulfilled = race.filter((r) => r.status === "fulfilled");
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);

    const finalized = await getBattleDetail(created.id);
    expect(finalized.status).toBe("finalized");
    expect(finalized.winnerUserId).toBe(alice.user.id);
    expect(finalized.isDraw).toBe(false);
    expect(finalized.totalVotes).toBe(2);

    const aliceLedgerCount = await PointLedgerModel.countDocuments({
      sourceType: "battle",
      sourceId: new mongoose.Types.ObjectId(created.id),
      userId: new mongoose.Types.ObjectId(alice.user.id),
    });
    const bobLedgerCount = await PointLedgerModel.countDocuments({
      sourceType: "battle",
      sourceId: new mongoose.Types.ObjectId(created.id),
      userId: new mongoose.Types.ObjectId(bob.user.id),
    });
    expect(aliceLedgerCount).toBe(1);
    expect(bobLedgerCount).toBe(1);

    const [aliceProfile, bobProfile] = await Promise.all([
      profileRepository.findByUserId(alice.user.id),
      profileRepository.findByUserId(bob.user.id),
    ]);

    expect(aliceProfile?.stats.battleWins).toBe(1);
    expect(aliceProfile?.stats.currentStreak).toBe(1);
    expect(aliceProfile?.stats.allTimePoints).toBe(BATTLE_SCORING.winBase);
    expect(aliceProfile?.badges).toContain(BATTLE_BADGES.firstWin);

    expect(bobProfile?.stats.battleLosses).toBe(1);
    expect(bobProfile?.stats.currentStreak).toBe(0);
    expect(bobProfile?.stats.allTimePoints).toBe(
      BATTLE_SCORING.participationLoss
    );
  });

  it("handles ties as draws and awards streak bonuses + hot_streak_3 badge", async () => {
    const p1 = await registerUser({
      email: "streak1@battle.test",
      password: "Password123!",
      username: "streak_champ",
      displayName: "Streak Champ",
    });
    const p2 = await registerUser({
      email: "streak2@battle.test",
      password: "Password123!",
      username: "rival_champ",
      displayName: "Rival Champ",
    });
    const voter = await registerUser({
      email: "v3@battle.test",
      password: "Password123!",
      username: "crowd_judge",
      displayName: "Crowd Judge",
    });

    // Win 3 straight battles for streak_champ
    for (let round = 1; round <= 3; round++) {
      const b = await createBattle(p1.user.id, {
        mode: "1v1_friend",
        opponentUsername: "rival_champ",
        topicOrPrompt: `Round ${round} showdown`,
        style: "savage",
        intensity: "savage",
        votingDurationHours: 24,
      });
      await respondToBattle(p2.user.id, b.id, { action: "accept" });
      await submitBattleBio(p1.user.id, b.id, {
        bio: `Round ${round} challenger bio.`,
        useProfileInfo: true,
      });
      await submitBattleBio(p2.user.id, b.id, {
        bio: `Round ${round} opponent bio.`,
        useProfileInfo: true,
      });
      await castVote(voter.user.id, {
        targetType: "battle",
        targetId: b.id,
        votedParticipantUserId: p1.user.id,
        reaction: "fire",
      });
      await BattleModel.findByIdAndUpdate(b.id, {
        $set: { votingEndsAt: new Date(Date.now() - 5000) },
      });

      // Verify lazy finalization through getBattleDetail
      const lazyDone = await getBattleDetail(b.id);
      expect(lazyDone.status).toBe("finalized");
      expect(lazyDone.winnerUserId).toBe(p1.user.id);
    }

    const champProfile = await profileRepository.findByUserId(p1.user.id);
    // Win 1 = 50, Win 2 = 60, Win 3 = 70 => total 180
    expect(champProfile?.stats.battleWins).toBe(3);
    expect(champProfile?.stats.currentStreak).toBe(3);
    expect(champProfile?.stats.bestStreak).toBe(3);
    expect(champProfile?.stats.allTimePoints).toBe(180);
    expect(champProfile?.badges).toContain(BATTLE_BADGES.streak3);

    // Draw battle with 0 votes resets streak & awards 20 pts each
    const drawBattle = await createBattle(p1.user.id, {
      mode: "1v1_friend",
      opponentUsername: "rival_champ",
      topicOrPrompt: "Quiet draw round",
      style: "wholesome",
      intensity: "mild",
      votingDurationHours: 24,
    });
    await respondToBattle(p2.user.id, drawBattle.id, { action: "accept" });
    await submitBattleBio(p1.user.id, drawBattle.id, { useProfileInfo: true });
    await submitBattleBio(p2.user.id, drawBattle.id, { useProfileInfo: true });
    await BattleModel.findByIdAndUpdate(drawBattle.id, {
      $set: { votingEndsAt: new Date(Date.now() - 5000) },
    });

    const finalizedDraw = await finalizeBattle(drawBattle.id);
    expect(finalizedDraw.isDraw).toBe(true);
    expect(finalizedDraw.winnerUserId).toBeNull();

    const champAfterDraw = await profileRepository.findByUserId(p1.user.id);
    expect(champAfterDraw?.stats.battleDraws).toBe(1);
    expect(champAfterDraw?.stats.currentStreak).toBe(0);
    expect(champAfterDraw?.stats.bestStreak).toBe(3);
    expect(champAfterDraw?.stats.allTimePoints).toBe(200);
  });
});
