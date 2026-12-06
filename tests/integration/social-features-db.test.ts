import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { BattleParticipantModel } from "@/models/battle-participant.model";
import { BattleModel } from "@/models/battle.model";
import { CommentModel } from "@/models/comment.model";
import { FollowModel } from "@/models/follow.model";
import { NotificationModel } from "@/models/notification.model";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { RoastRequestModel } from "@/models/roast-request.model";
import { RoastModel } from "@/models/roast.model";
import { SavedRoastModel } from "@/models/saved-roast.model";
import { SeasonModel } from "@/models/season.model";
import { UserBlockModel } from "@/models/user-block.model";
import { UserModel } from "@/models/user.model";
import { VoteModel } from "@/models/vote.model";
import { profileRepository } from "@/repositories/profile.repository";
import {
  createArenaRequest,
  getDailyRoastOfTheDay,
  respondToArenaRequestOutcome,
  submitArenaRoast,
} from "@/services/arena.service";
import { registerUser } from "@/services/auth.service";
import { createBattle, respondToBattle } from "@/services/battle.service";
import {
  addCommentToBattle,
  listCommentsForBattle,
} from "@/services/comment.service";
import {
  followTargetUser,
  listFollowConnections,
  unfollowTargetUser,
} from "@/services/follow.service";
import { blockTargetUser } from "@/services/moderation.service";
import {
  listMyNotifications,
  markMyNotificationsRead,
} from "@/services/notification.service";
import { getPublicProfile } from "@/services/profile.service";
import {
  listMySavedRoasts,
  saveTargetRoast,
  unsaveTargetRoast,
} from "@/services/saved-roast.service";
import { castVote } from "@/services/vote.service";

let mongoServer: MongoMemoryServer | null = null;

describe("Phase 8 Social Graph, Saved Roasts, Revenge, Battle Comments & Notifications", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "social-integration-secret-123456";

    await connectMongoose();
    await Promise.all([
      UserModel.syncIndexes(),
      ProfileModel.syncIndexes(),
      RateLimitModel.syncIndexes(),
      UserBlockModel.syncIndexes(),
      RoastRequestModel.syncIndexes(),
      RoastModel.syncIndexes(),
      CommentModel.syncIndexes(),
      VoteModel.syncIndexes(),
      SeasonModel.syncIndexes(),
      BattleModel.syncIndexes(),
      BattleParticipantModel.syncIndexes(),
      FollowModel.syncIndexes(),
      SavedRoastModel.syncIndexes(),
      NotificationModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      ProfileModel.deleteMany({}),
      RateLimitModel.deleteMany({}),
      UserBlockModel.deleteMany({}),
      RoastRequestModel.deleteMany({}),
      RoastModel.deleteMany({}),
      CommentModel.deleteMany({}),
      VoteModel.deleteMany({}),
      SeasonModel.deleteMany({}),
      BattleModel.deleteMany({}),
      BattleParticipantModel.deleteMany({}),
      FollowModel.deleteMany({}),
      SavedRoastModel.deleteMany({}),
      NotificationModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("handles follow/unfollow, followers_only privacy unlock, block checks, and follow notifications", async () => {
    const alice = await registerUser({
      email: "sa@test.local",
      password: "Password123!",
      username: "social_alice",
      displayName: "Alice",
    });
    const bob = await registerUser({
      email: "sb@test.local",
      password: "Password123!",
      username: "social_bob",
      displayName: "Bob",
    });
    const carol = await registerUser({
      email: "sc@test.local",
      password: "Password123!",
      username: "social_carol",
      displayName: "Carol",
    });

    await profileRepository.updateByUserId(bob.user.id, {
      displayName: "Bob",
      bio: "Secret roast vault bio",
      roastPreference: "savage",
      privacy: {
        profileVisibility: "followers_only",
        allowRandomBattles: true,
        allowFriendChallenges: true,
        showBattleHistory: true,
      },
    });

    // Reject self-follow
    await expect(
      followTargetUser(alice.user.id, alice.user.id)
    ).rejects.toMatchObject({ code: "CANNOT_FOLLOW_SELF" });

    // Non-follower sees restricted followers_only profile
    const beforeFollow = await getPublicProfile("social_bob", alice.user.id);
    expect(beforeFollow?.isRestricted).toBe(true);
    expect(beforeFollow?.profile.bio).toBe("");

    // Follow unlocks followers_only profile & avoids duplicate notification on repeat
    const f1 = await followTargetUser(alice.user.id, bob.user.id);
    const f2 = await followTargetUser(alice.user.id, bob.user.id);
    expect(f1.followerCount).toBe(1);
    expect(f2.followerCount).toBe(1);

    const afterFollow = await getPublicProfile("social_bob", alice.user.id);
    expect(afterFollow?.isRestricted).toBe(false);
    expect(afterFollow?.profile.bio).toBe("Secret roast vault bio");
    expect(afterFollow?.social.isFollowing).toBe(true);

    const followersPage = await listFollowConnections({
      targetUserId: bob.user.id,
      direction: "followers",
      query: { limit: 20 },
      viewerUserId: alice.user.id,
    });
    expect(followersPage.items).toHaveLength(1);
    expect(followersPage.items[0]?.username).toBe("social_alice");

    const alerts = await listMyNotifications(bob.user.id, {
      filter: "all",
      limit: 20,
    });
    expect(alerts.items).toHaveLength(1);
    expect(alerts.items[0]?.type).toBe("new_follower");
    expect(alerts.unreadCount).toBe(1);

    // Marking read zeroes unreadCount
    const readRes = await markMyNotificationsRead(bob.user.id, {
      markAll: true,
    });
    expect(readRes.unreadCount).toBe(0);

    // Unfollow restores restriction
    await unfollowTargetUser(alice.user.id, bob.user.id);
    const afterUnfollow = await getPublicProfile("social_bob", alice.user.id);
    expect(afterUnfollow?.isRestricted).toBe(true);

    // Blocked users cannot follow each other
    await blockTargetUser(carol.user.id, bob.user.id);
    await expect(
      followTargetUser(carol.user.id, bob.user.id)
    ).rejects.toMatchObject({ code: "BLOCKED_INTERACTION" });
  });

  it("supports idempotent saved roast bookmarks, Revenge Roast, accept_loss, and Daily Roast selection", async () => {
    const op = await registerUser({
      email: "op@test.local",
      password: "Password123!",
      username: "hotseat_op",
      displayName: "Hot Seat OP",
    });
    const attacker = await registerUser({
      email: "att@test.local",
      password: "Password123!",
      username: "crowd_roaster",
      displayName: "Crowd Roaster",
    });
    const judge = await registerUser({
      email: "jdg@test.local",
      password: "Password123!",
      username: "daily_judge",
      displayName: "Daily Judge",
    });

    const req = await createArenaRequest(op.user.id, {
      promptText: "Roast my calendar full of meetings that could be Slack messages.",
      preferredStyle: "savage",
    });

    const roast = await submitArenaRoast(attacker.user.id, req.id, {
      content: "Even your Google Calendar sends automated apologies to attendees.",
      style: "savage",
    });

    // Duplicate bookmark saves increment saveCount strictly once
    const s1 = await saveTargetRoast(judge.user.id, roast.id);
    const s2 = await saveTargetRoast(judge.user.id, roast.id);
    expect(s1).toEqual({ saved: true, saveCount: 1 });
    expect(s2).toEqual({ saved: true, saveCount: 1 });

    const savedList = await listMySavedRoasts(judge.user.id, { limit: 15 });
    expect(savedList.items).toHaveLength(1);
    expect(savedList.items[0]?.id).toBe(roast.id);

    const unsaved = await unsaveTargetRoast(judge.user.id, roast.id);
    expect(unsaved).toEqual({ saved: false, saveCount: 0 });

    // Non-OP cannot trigger Revenge Roast
    await expect(
      respondToArenaRequestOutcome(attacker.user.id, req.id, {
        action: "revenge_roast",
        content: "Trying to hijack OP revenge thread!",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // OP drops Revenge Roast -> transitions request & notifies attacker
    const revengeOutcome = await respondToArenaRequestOutcome(
      op.user.id,
      req.id,
      {
        action: "revenge_roast",
        content: "At least my calendar has invitations unlike your empty Friday nights.",
        targetRoastId: roast.id,
      }
    );
    expect(revengeOutcome.request.status).toBe("revenge_posted");
    expect(revengeOutcome.revengeRoast?.roastType).toBe("revenge");
    expect(revengeOutcome.revengeRoast?.subjectUserId).toBe(attacker.user.id);

    const attackerAlerts = await listMyNotifications(attacker.user.id, {
      filter: "unread",
      limit: 10,
    });
    expect(
      attackerAlerts.items.some((n) => n.type === "revenge_posted")
    ).toBe(true);

    // Separate Hot Seat accepts loss cleanly
    const req2 = await createArenaRequest(op.user.id, {
      promptText: "Round two hot seat prompt for surrender test.",
      preferredStyle: "mild",
    });
    const lossOutcome = await respondToArenaRequestOutcome(
      op.user.id,
      req2.id,
      { action: "accept_loss" }
    );
    expect(lossOutcome.request.status).toBe("loss_accepted");

    // Vote up original roast & select Daily Roast of the Day consistently
    await castVote(judge.user.id, {
      targetType: "roast",
      targetId: roast.id,
      reaction: "fire",
    });
    const featuredA = await getDailyRoastOfTheDay(judge.user.id);
    const featuredB = await getDailyRoastOfTheDay(op.user.id);
    expect(featuredA?.id).toBe(roast.id);
    expect(featuredB?.id).toBe(roast.id);
  });

  it("supports Battle Comments and dispatches battle_comment alerts cleanly", async () => {
    const f1 = await registerUser({
      email: "bf1@test.local",
      password: "Password123!",
      username: "fighter_one",
      displayName: "Fighter One",
    });
    const f2 = await registerUser({
      email: "bf2@test.local",
      password: "Password123!",
      username: "fighter_two",
      displayName: "Fighter Two",
    });
    const spectator = await registerUser({
      email: "bspec@test.local",
      password: "Password123!",
      username: "ringside_fan",
      displayName: "Ringside Fan",
    });

    const battle = await createBattle(f1.user.id, {
      mode: "1v1_friend",
      opponentUsername: "fighter_two",
      topicOrPrompt: "Who deserves ringside slander?",
      style: "savage",
      intensity: "savage",
      votingDurationHours: 24,
    });
    await respondToBattle(f2.user.id, battle.id, { action: "accept" });

    const comment = await addCommentToBattle({
      battleId: battle.id,
      authorId: spectator.user.id,
      data: { content: "Both fighters came in swinging — voting Fire on sight." },
    });
    expect(comment.targetType).toBe("battle");

    const updatedBattle = await BattleModel.findById(battle.id).lean();
    expect(updatedBattle?.commentCount).toBe(1);

    const listed = await listCommentsForBattle({
      battleId: battle.id,
      limit: 20,
      viewerUserId: spectator.user.id,
    });
    expect(listed.items).toHaveLength(1);

    const f1Alerts = await listMyNotifications(f1.user.id, {
      filter: "all",
      limit: 20,
    });
    expect(
      f1Alerts.items.some((a) => a.type === "battle_comment")
    ).toBe(true);
  });
});
