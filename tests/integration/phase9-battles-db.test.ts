import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { BattleParticipantModel } from "@/models/battle-participant.model";
import { BattleModel } from "@/models/battle.model";
import { NotificationModel } from "@/models/notification.model";
import { PointLedgerModel } from "@/models/point-ledger.model";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { SeasonModel } from "@/models/season.model";
import { UserBlockModel } from "@/models/user-block.model";
import { UserModel } from "@/models/user.model";
import { VoteModel } from "@/models/vote.model";
import { BATTLE_SCORING } from "@/lib/scoring";
import { profileRepository } from "@/repositories/profile.repository";
import { registerUser } from "@/services/auth.service";
import {
  createBattle,
  finalizeBattle,
  listBattles,
  respondToBattle,
  submitBattleBio,
} from "@/services/battle.service";
import { blockTargetUser } from "@/services/moderation.service";
import { castVote } from "@/services/vote.service";

const { generatePairMock, generateGroupMock } = vi.hoisted(() => ({
  generatePairMock: vi.fn(),
  generateGroupMock: vi.fn(),
}));

vi.mock("@/lib/ai/openrouter", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/openrouter")>(
    "@/lib/ai/openrouter"
  );
  return {
    ...actual,
    generateBattleRoastsFromOpenRouter: generatePairMock,
    generateGroupBattleRoastsFromOpenRouter: generateGroupMock,
  };
});

let mongoServer: MongoMemoryServer | null = null;

describe("Phase 9 Roast Roulette & 4-8 Player Group Battles MongoDB Integration", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "phase9-integration-secret-123456";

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
      NotificationModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    generatePairMock.mockResolvedValue({
      pair: {
        challengerRoast: {
          angle: "Deadpan",
          content: "You spun Roulette like your dignity wasn't already on clearance.",
        },
        opponentRoast: {
          angle: "Hyperbole",
          content: "Your calendar is emptier than your coffee mug by 9 AM.",
        },
      },
      modelUsed: "openai/gpt-4o-mini",
      latencyMs: 140,
      tokenUsage: { promptTokens: 100, completionTokens: 60, totalTokens: 160 },
    });

    generateGroupMock.mockResolvedValue({
      roasts: [
        {
          username: "g_host",
          angle: "Observational",
          content: "Organized a four-person roast because solo therapy lacked applause.",
        },
        {
          username: "g_two",
          angle: "Deadpan",
          content: "Shows up late even to a digital group-chat ambush.",
        },
        {
          username: "g_three",
          angle: "Hyperbole",
          content: "Brought unmatched main-character energy to a four-way pileup.",
        },
        {
          username: "g_four",
          angle: "Plot Twist",
          content: "Still insists every typo is minimalist branding.",
        },
      ],
      modelUsed: "openai/gpt-4o-mini",
      latencyMs: 240,
      tokenUsage: { promptTokens: 200, completionTokens: 120, totalTokens: 320 },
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
      NotificationModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("pairs two Roast Roulette spinners into an active duel", async () => {
    const u1 = await registerUser({
      email: "r1@test.local",
      password: "Password123!",
      username: "roulette_one",
      displayName: "Roulette One",
    });
    const u2 = await registerUser({
      email: "r2@test.local",
      password: "Password123!",
      username: "roulette_two",
      displayName: "Roulette Two",
    });

    // Ensure u2 temporarily opts out so u1 opens an unclaimed roulette queue
    await profileRepository.updateByUserId(u2.user.id, {
      displayName: "Roulette Two",
      bio: "",
      roastPreference: "savage",
      privacy: {
        profileVisibility: "public",
        allowRandomBattles: false,
        allowFriendChallenges: true,
        showBattleHistory: true,
      },
    });

    const firstSpin = await createBattle(u1.user.id, {
      mode: "roulette",
      style: "savage",
      intensity: "savage",
      votingDurationHours: 24,
    });
    expect(firstSpin.mode).toBe("roulette");
    expect(firstSpin.status).toBe("pending_acceptance");

    // Second spinner claims firstSpin automatically
    const secondSpin = await createBattle(u2.user.id, {
      mode: "roulette",
      style: "savage",
      intensity: "savage",
      votingDurationHours: 24,
    });
    expect(secondSpin.id).toBe(firstSpin.id);
    expect(secondSpin.status).toBe("awaiting_submissions");
    expect(secondSpin.participants).toHaveLength(2);

    await submitBattleBio(u1.user.id, firstSpin.id, { useProfileInfo: true });
    const live = await submitBattleBio(u2.user.id, firstSpin.id, {
      useProfileInfo: true,
    });
    expect(live.status).toBe("voting_open");
    expect(generatePairMock).toHaveBeenCalledTimes(1);
  });

  it("runs a full 4-player Group Roast battle with capacity lock, group AI generation, voting, and finalization", async () => {
    const host = await registerUser({
      email: "gh@test.local",
      password: "Password123!",
      username: "g_host",
      displayName: "Group Host",
    });
    const p2 = await registerUser({
      email: "g2@test.local",
      password: "Password123!",
      username: "g_two",
      displayName: "Player Two",
    });
    const p3 = await registerUser({
      email: "g3@test.local",
      password: "Password123!",
      username: "g_three",
      displayName: "Player Three",
    });
    const p4 = await registerUser({
      email: "g4@test.local",
      password: "Password123!",
      username: "g_four",
      displayName: "Player Four",
    });
    const extra = await registerUser({
      email: "g5@test.local",
      password: "Password123!",
      username: "g_extra",
      displayName: "Extra User",
    });
    const spectator = await registerUser({
      email: "gs@test.local",
      password: "Password123!",
      username: "g_voter",
      displayName: "Group Voter",
    });

    const lobby = await createBattle(host.user.id, {
      mode: "group",
      maxParticipants: 4,
      topicOrPrompt: "4-Player Chaos Roast",
      style: "savage",
      intensity: "nuclear",
      votingDurationHours: 24,
    });
    expect(lobby.mode).toBe("group");
    expect(lobby.maxParticipants).toBe(4);
    expect(lobby.status).toBe("pending_acceptance");

    // Cannot start early with < 4 contenders
    await expect(
      respondToBattle(host.user.id, lobby.id, { action: "start" })
    ).rejects.toMatchObject({ code: "NOT_ENOUGH_PARTICIPANTS" });

    // Joiners 2 & 3 enter while remaining pending_acceptance
    await respondToBattle(p2.user.id, lobby.id, { action: "accept" });
    const after3 = await respondToBattle(p3.user.id, lobby.id, {
      action: "accept",
    });
    expect(after3.status).toBe("pending_acceptance");

    // Blocked user cannot join existing member's group lobby
    await blockTargetUser(extra.user.id, p2.user.id);
    await expect(
      respondToBattle(extra.user.id, lobby.id, { action: "accept" })
    ).rejects.toMatchObject({ code: "BLOCKED_INTERACTION" });

    // 4th contender fills lobby and transitions to awaiting_submissions
    const fullLobby = await respondToBattle(p4.user.id, lobby.id, {
      action: "accept",
    });
    expect(fullLobby.status).toBe("awaiting_submissions");
    expect(fullLobby.participants).toHaveLength(4);

    // Late joiner rejected because lobby already moved past pending_acceptance
    await expect(
      respondToBattle(spectator.user.id, lobby.id, { action: "accept" })
    ).rejects.toMatchObject({ code: "INVALID_BATTLE_STATE" });

    // Confirm Mine filter finds group lobby for joined participant p3
    const p3Mine = await listBattles(
      { status: "all", mode: "all", scope: "mine", limit: 12 },
      p3.user.id
    );
    expect(p3Mine.items.some((b) => b.id === lobby.id)).toBe(true);

    // First 3 submit without triggering AI yet
    await submitBattleBio(host.user.id, lobby.id, { useProfileInfo: true });
    await submitBattleBio(p2.user.id, lobby.id, { useProfileInfo: true });
    await submitBattleBio(p3.user.id, lobby.id, { useProfileInfo: true });
    expect(generateGroupMock).not.toHaveBeenCalled();

    // 4th submission triggers AI group roast generation & opens voting
    const openVoting = await submitBattleBio(p4.user.id, lobby.id, {
      bio: "Always debugging in production",
      useProfileInfo: true,
    });
    expect(generateGroupMock).toHaveBeenCalledTimes(1);
    expect(openVoting.status).toBe("voting_open");
    expect(
      openVoting.participants.every((p) => Boolean(p.roastContent))
    ).toBe(true);

    // Participant cannot vote in their own group battle
    await expect(
      castVote(p3.user.id, {
        targetType: "battle",
        targetId: lobby.id,
        votedParticipantUserId: p3.user.id,
        reaction: "fire",
      })
    ).rejects.toMatchObject({ code: "SELF_VOTE_NOT_ALLOWED" });

    // Spectator votes Fire (+3) on p3
    await castVote(spectator.user.id, {
      targetType: "battle",
      targetId: lobby.id,
      votedParticipantUserId: p3.user.id,
      reaction: "fire",
    });

    await BattleModel.findByIdAndUpdate(lobby.id, {
      $set: { votingEndsAt: new Date(Date.now() - 5000) },
    });

    const done = await finalizeBattle(lobby.id);
    expect(done.status).toBe("finalized");
    expect(done.winnerUserId).toBe(p3.user.id);
    expect(done.isDraw).toBe(false);

    const [winnerProf, hostProf] = await Promise.all([
      profileRepository.findByUserId(p3.user.id),
      profileRepository.findByUserId(host.user.id),
    ]);
    expect(winnerProf?.stats.battleWins).toBe(1);
    expect(winnerProf?.stats.allTimePoints).toBe(BATTLE_SCORING.winBase);
    expect(hostProf?.stats.battleLosses).toBe(1);
    expect(hostProf?.stats.allTimePoints).toBe(
      BATTLE_SCORING.participationLoss
    );
  });

  it("allows a group host to launch submissions early once 4 contenders join a 6-seat lobby", async () => {
    const host = await registerUser({
      email: "e1@test.local",
      password: "Password123!",
      username: "early_host",
      displayName: "Early Host",
    });
    const m2 = await registerUser({
      email: "e2@test.local",
      password: "Password123!",
      username: "early_two",
      displayName: "Early Two",
    });
    const m3 = await registerUser({
      email: "e3@test.local",
      password: "Password123!",
      username: "early_three",
      displayName: "Early Three",
    });
    const m4 = await registerUser({
      email: "e4@test.local",
      password: "Password123!",
      username: "early_four",
      displayName: "Early Four",
    });

    const sixSeat = await createBattle(host.user.id, {
      mode: "group",
      maxParticipants: 6,
      style: "mild",
      intensity: "medium",
      votingDurationHours: 24,
    });
    await respondToBattle(m2.user.id, sixSeat.id, { action: "accept" });
    await respondToBattle(m3.user.id, sixSeat.id, { action: "accept" });
    await respondToBattle(m4.user.id, sixSeat.id, { action: "accept" });

    // Non-host cannot force start
    await expect(
      respondToBattle(m2.user.id, sixSeat.id, { action: "start" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const launched = await respondToBattle(host.user.id, sixSeat.id, {
      action: "start",
    });
    expect(launched.status).toBe("awaiting_submissions");
    expect(launched.participants).toHaveLength(4);
  });
});
