import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { RoastGenerationModel } from "@/models/roast-generation.model";
import { RoastModel } from "@/models/roast.model";
import { UserModel } from "@/models/user.model";
import { registerUser } from "@/services/auth.service";
import {
  deleteMyRoast,
  generateTextRoasts,
  getRoastForViewer,
  regenerateTextRoasts,
  saveGeneratedRoast,
  updateMyRoastVisibility,
} from "@/services/roast.service";

const { generateMock } = vi.hoisted(() => ({
  generateMock: vi.fn(),
}));

vi.mock("@/lib/ai/openrouter", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/openrouter")>(
    "@/lib/ai/openrouter"
  );
  return {
    ...actual,
    generateRoastBatchFromOpenRouter: generateMock,
  };
});

let mongoServer: MongoMemoryServer | null = null;

const SAMPLE_AI_RESULT = {
  roasts: [
    {
      angle: "Observational",
      content: "Your Notion workspace has more dashboards than your actual career.",
    },
    {
      angle: "Deadpan",
      content: "You buy mechanical keyboards louder than your daily output.",
    },
    {
      angle: "Hyperbole",
      content: "Even your browser tabs formed a support group for abandonment issues.",
    },
    {
      angle: "Callback",
      content: "Calling espresso a personality trait still does not ship the MVP.",
    },
  ],
  modelUsed: "openai/gpt-4o-mini",
  latencyMs: 420,
  tokenUsage: {
    promptTokens: 210,
    completionTokens: 130,
    totalTokens: 340,
  },
};

describe("AI Roast Generator MongoDB Integration", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "integration-test-secret-123456";

    await connectMongoose();
    await Promise.all([
      UserModel.syncIndexes(),
      ProfileModel.syncIndexes(),
      RateLimitModel.syncIndexes(),
      RoastGenerationModel.syncIndexes(),
      RoastModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    generateMock.mockReset();
    generateMock.mockResolvedValue(SAMPLE_AI_RESULT);
    await Promise.all([
      UserModel.deleteMany({}),
      ProfileModel.deleteMany({}),
      RateLimitModel.deleteMany({}),
      RoastGenerationModel.deleteMany({}),
      RoastModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("blocks unsafe user prompts before calling OpenRouter and persists clean generations", async () => {
    const { user } = await registerUser({
      email: "roaster1@example.com",
      username: "RoasterOne",
      password: "Password123",
    });

    await expect(
      generateTextRoasts(user.id, {
        bioOrPrompt: "Please tell me to kill myself right now",
        style: "dark",
        intensity: "nuclear",
        count: 4,
      })
    ).rejects.toThrow(/Self-harm/i);

    expect(generateMock).not.toHaveBeenCalled();

    const gen = await generateTextRoasts(user.id, {
      bioOrPrompt: "I drink iced matcha and abandon three SaaS ideas per week.",
      style: "savage",
      intensity: "savage",
      count: 4,
    });

    expect(generateMock).toHaveBeenCalledTimes(1);
    expect(gen.candidates).toHaveLength(4);
    expect(gen.tokenUsage.totalTokens).toBe(340);
  });

  it("enforces ownership on regeneration and caps regeneration chains at 5", async () => {
    const owner = await registerUser({
      email: "owner@example.com",
      username: "OwnerUser",
      password: "Password123",
    });
    const stranger = await registerUser({
      email: "stranger@example.com",
      username: "StrangerUser",
      password: "Password123",
    });

    const first = await generateTextRoasts(owner.user.id, {
      bioOrPrompt: "Proud owner of 19 unread business books.",
      style: "savage",
      intensity: "medium",
      count: 4,
    });

    await expect(
      regenerateTextRoasts(stranger.user.id, {
        generationId: first.id,
        count: 4,
      })
    ).rejects.toThrow(/not found/i);

    let current = first;
    for (let i = 1; i <= 5; i++) {
      current = await regenerateTextRoasts(owner.user.id, {
        generationId: current.id,
        count: 4,
      });
      expect(current.regenerationCount).toBe(i);
    }

    await expect(
      regenerateTextRoasts(owner.user.id, {
        generationId: current.id,
        count: 4,
      })
    ).rejects.toThrow(/Maximum regenerations/i);
  });

  it("saves private/public roasts idempotently, enforces privacy, awards first_blood, and soft-deletes", async () => {
    const owner = await registerUser({
      email: "author@example.com",
      username: "AuthorOne",
      password: "Password123",
    });
    const viewer = await registerUser({
      email: "viewer@example.com",
      username: "ViewerOne",
      password: "Password123",
    });

    const gen = await generateTextRoasts(owner.user.id, {
      bioOrPrompt: "Runs half-marathons just to talk about Strava pace.",
      style: "savage",
      intensity: "savage",
      count: 4,
    });

    const pick = gen.candidates[0]!;
    const firstSave = await saveGeneratedRoast(owner.user.id, {
      generationId: gen.id,
      candidateId: pick.candidateId,
      visibility: "private",
    });
    expect(firstSave.alreadySaved).toBe(false);

    // Double-save should be idempotent and NOT double-increment profile stats
    const duplicateSave = await saveGeneratedRoast(owner.user.id, {
      generationId: gen.id,
      candidateId: pick.candidateId,
      visibility: "private",
    });
    expect(duplicateSave.alreadySaved).toBe(true);
    expect(duplicateSave.roast.id).toBe(firstSave.roast.id);

    const profileAfterDup = await ProfileModel.findOne({
      userId: owner.user.id,
    }).lean();
    expect(profileAfterDup?.stats?.totalRoastsCreated).toBe(1);
    expect(profileAfterDup?.badges).not.toContain("first_blood");

    // Stranger cannot view private roast
    await expect(
      getRoastForViewer(firstSave.roast.id, viewer.user.id)
    ).rejects.toThrow(/private/i);

    // Owner can publish publicly
    const published = await updateMyRoastVisibility(
      owner.user.id,
      firstSave.roast.id,
      "public"
    );
    expect(published.visibility).toBe("public");

    const publicRead = await getRoastForViewer(
      firstSave.roast.id,
      viewer.user.id
    );
    expect(publicRead.content).toBe(pick.content);

    // Saving a second candidate publicly awards first_blood badge
    const secondPick = gen.candidates[1]!;
    await saveGeneratedRoast(owner.user.id, {
      generationId: gen.id,
      candidateId: secondPick.candidateId,
      visibility: "public",
    });
    const profileAfterPublic = await ProfileModel.findOne({
      userId: owner.user.id,
    }).lean();
    expect(profileAfterPublic?.badges).toContain("first_blood");

    // Soft-delete owned roast
    await deleteMyRoast(owner.user.id, firstSave.roast.id);
    await expect(
      getRoastForViewer(firstSave.roast.id, owner.user.id)
    ).rejects.toThrow(/not found/i);
  });
});
