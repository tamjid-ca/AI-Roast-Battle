import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { CommentModel } from "@/models/comment.model";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { ReportModel } from "@/models/report.model";
import { RoastRequestModel } from "@/models/roast-request.model";
import { RoastModel } from "@/models/roast.model";
import { UserBlockModel } from "@/models/user-block.model";
import { UserModel } from "@/models/user.model";
import { registerUser } from "@/services/auth.service";
import {
  createArenaRequest,
  getArenaFeed,
  getEnrichedRoastDetail,
  submitArenaRoast,
} from "@/services/arena.service";
import {
  addCommentToRoast,
  listCommentsForRoast,
} from "@/services/comment.service";
import {
  blockTargetUser,
  createContentReport,
  listAdminReports,
  resolveAdminReport,
} from "@/services/moderation.service";

let mongoServer: MongoMemoryServer | null = null;

describe("Public Arena, Comments, Blocks & Moderation Integration", () => {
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
      RoastRequestModel.syncIndexes(),
      CommentModel.syncIndexes(),
      ReportModel.syncIndexes(),
      UserBlockModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      ProfileModel.deleteMany({}),
      RateLimitModel.deleteMany({}),
      RoastModel.deleteMany({}),
      RoastRequestModel.deleteMany({}),
      CommentModel.deleteMany({}),
      ReportModel.deleteMany({}),
      UserBlockModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("handles hot-seat submission, prevents self-roasting, updates counters, and paginates public feed", async () => {
    const alice = await registerUser({
      email: "alice@example.com",
      username: "AliceArena",
      password: "Password123",
    });
    const bob = await registerUser({
      email: "bob@example.com",
      username: "BobRoaster",
      password: "Password123",
    });

    const req = await createArenaRequest(alice.user.id, {
      promptText: "I put 'thought leader' in my bio with 14 followers.",
      preferredStyle: "savage",
    });

    await expect(
      submitArenaRoast(alice.user.id, req.id, {
        content: "Attempting to roast myself for free stats.",
        style: "savage",
      })
    ).rejects.toThrow(/own hot-seat/i);

    const r1 = await submitArenaRoast(bob.user.id, req.id, {
      content: "Even your echo chamber asked to be muted after two posts.",
      style: "savage",
    });
    const r2 = await submitArenaRoast(bob.user.id, req.id, {
      content: "Fourteen followers and eleven of them are password reset bots.",
      style: "savage",
    });

    // Add one private roast to confirm feed excludes private items
    await RoastModel.create({
      authorId: new mongoose.Types.ObjectId(bob.user.id),
      content: "Private burn that must stay invisible in public feed.",
      intensity: "mild",
      style: "mild",
      visibility: "private",
      moderationStatus: "active",
    });

    // Set distinct scores for top sort verification
    await RoastModel.updateOne({ _id: r1.id }, { $set: { score: 15 } });
    await RoastModel.updateOne({ _id: r2.id }, { $set: { score: 3 } });

    const page1 = await getArenaFeed({
      sort: "recent",
      limit: 1,
      viewerUserId: null,
    });
    expect(page1.items).toHaveLength(1);
    expect(page1.hasMore).toBe(true);
    expect(page1.items[0]?.id).toBe(r2.id);
    expect(page1.items[0]?.author?.username).toBe("BobRoaster");

    const page2 = await getArenaFeed({
      sort: "recent",
      cursor: page1.nextCursor ?? undefined,
      limit: 5,
      viewerUserId: null,
    });
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0]?.id).toBe(r1.id);
    expect(page2.hasMore).toBe(false);

    const topFeed = await getArenaFeed({
      sort: "top",
      limit: 5,
      viewerUserId: null,
    });
    expect(topFeed.items.map((x) => x.id)).toEqual([r1.id, r2.id]);

    const aliceProfile = await ProfileModel.findOne({
      userId: alice.user.id,
    }).lean();
    expect(aliceProfile?.stats?.totalRoastsReceived).toBe(2);
  });

  it("enforces mutual user blocking across feeds, hot-seat, roast details, and comments", async () => {
    const alice = await registerUser({
      email: "alice2@example.com",
      username: "AliceTwo",
      password: "Password123",
    });
    const bob = await registerUser({
      email: "bob2@example.com",
      username: "BobTwo",
      password: "Password123",
    });

    const req = await createArenaRequest(alice.user.id, {
      promptText: "I wear sunglasses indoors while writing CSS.",
      preferredStyle: "dark",
    });

    const roast = await submitArenaRoast(bob.user.id, req.id, {
      content: "Even dark mode can't hide how misaligned those flexboxes are.",
      style: "dark",
    });

    await blockTargetUser(alice.user.id, bob.user.id);

    const feedForAlice = await getArenaFeed({
      sort: "recent",
      limit: 10,
      viewerUserId: alice.user.id,
    });
    expect(feedForAlice.items).toHaveLength(0);

    await expect(
      getEnrichedRoastDetail(roast.id, alice.user.id)
    ).rejects.toThrow(/not found/i);

    await expect(
      submitArenaRoast(bob.user.id, req.id, {
        content: "Trying to interact after being blocked.",
        style: "savage",
      })
    ).rejects.toThrow(/blocked/i);

    await expect(
      addCommentToRoast({
        roastId: roast.id,
        authorId: alice.user.id,
        data: { content: "Blocked comment check" },
      })
    ).rejects.toThrow(/blocked/i);
  });

  it("supports paginated comments, duplicate-safe reports, and moderator enforcement", async () => {
    const alice = await registerUser({
      email: "alice3@example.com",
      username: "AliceThree",
      password: "Password123",
    });
    const bob = await registerUser({
      email: "bob3@example.com",
      username: "BobThree",
      password: "Password123",
    });
    const mod = await registerUser({
      email: "mod@example.com",
      username: "ModChief",
      password: "Password123",
    });
    await UserModel.updateOne(
      { _id: mod.user.id },
      { $set: { role: "moderator" } }
    );

    const req = await createArenaRequest(alice.user.id, {
      promptText: "I bring a mechanical keyboard to quiet coffee shops.",
      preferredStyle: "savage",
    });
    const roast = await submitArenaRoast(bob.user.id, req.id, {
      content: "Baristas call your blue switches a noise ordinance violation.",
      style: "savage",
    });

    const c1 = await addCommentToRoast({
      roastId: roast.id,
      authorId: alice.user.id,
      data: { content: "Fair hit, honestly." },
    });
    const c2 = await addCommentToRoast({
      roastId: roast.id,
      authorId: mod.user.id,
      data: { content: "Blue switches should require a permit." },
    });

    const commentPage1 = await listCommentsForRoast({
      roastId: roast.id,
      limit: 1,
      viewerUserId: alice.user.id,
    });
    expect(commentPage1.items.map((c) => c.id)).toEqual([c2.id]);
    expect(commentPage1.hasMore).toBe(true);

    const commentPage2 = await listCommentsForRoast({
      roastId: roast.id,
      cursor: commentPage1.nextCursor ?? undefined,
      limit: 5,
      viewerUserId: alice.user.id,
    });
    expect(commentPage2.items.map((c) => c.id)).toEqual([c1.id]);

    // Self-report blocked
    await expect(
      createContentReport(bob.user.id, {
        targetType: "roast",
        targetId: roast.id,
        reason: "spam",
        details: "",
      })
    ).rejects.toThrow(/own account or content/i);

    const report = await createContentReport(alice.user.id, {
      targetType: "roast",
      targetId: roast.id,
      reason: "harassment",
      details: "Test report",
    });

    // Duplicate report rejected
    await expect(
      createContentReport(alice.user.id, {
        targetType: "roast",
        targetId: roast.id,
        reason: "spam",
        details: "",
      })
    ).rejects.toThrow(/already reported/i);

    const pending = await listAdminReports("pending", 10);
    expect(pending).toHaveLength(1);
    expect(pending[0]?.targetPreview.authorUsername).toBe("BobThree");

    // Moderator hides roast and suspends Bob
    await resolveAdminReport(report.id, mod.user.id, {
      action: "hide_content",
      resolutionNote: "Hidden during review",
    });

    const feedAfterHide = await getArenaFeed({
      sort: "recent",
      limit: 10,
      viewerUserId: null,
    });
    expect(feedAfterHide.items).toHaveLength(0);

    const report2 = await createContentReport(alice.user.id, {
      targetType: "user",
      targetId: bob.user.id,
      reason: "harassment",
      details: "Repeated abuse",
    });
    await resolveAdminReport(report2.id, mod.user.id, {
      action: "suspend_user",
      resolutionNote: "Account suspended",
    });

    const bobAfter = await UserModel.findById(bob.user.id).lean();
    expect(bobAfter?.status).toBe("suspended");
  });
});
