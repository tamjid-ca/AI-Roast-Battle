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
  deleteOwnedUploadedAsset,
  generateVisionRoasts,
  regenerateTextRoasts,
  saveGeneratedRoast,
} from "@/services/roast.service";

const { generateVisionMock, destroyAssetMock } = vi.hoisted(() => ({
  generateVisionMock: vi.fn(),
  destroyAssetMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/ai/openrouter", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/openrouter")>(
    "@/lib/ai/openrouter"
  );
  return {
    ...actual,
    generateVisionRoastBatchFromOpenRouter: generateVisionMock,
  };
});

vi.mock("@/lib/cloudinary", async () => {
  const actual = await vi.importActual<typeof import("@/lib/cloudinary")>(
    "@/lib/cloudinary"
  );
  return {
    ...actual,
    destroyCloudinaryAsset: destroyAssetMock,
  };
});

let mongoServer: MongoMemoryServer | null = null;

describe("Phase 7 Selfie Vision Roasting & Cloudinary Deletion Integration", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "vision-integration-secret-123456";
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "1234567890";
    process.env.CLOUDINARY_API_SECRET = "cloudinary-secret-for-tests";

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
    vi.clearAllMocks();
    generateVisionMock.mockResolvedValue({
      roasts: [
        {
          angle: "Observational",
          content: "That ring-light reflection in your glasses is working harder than your skincare routine.",
        },
        {
          angle: "Deadpan",
          content: "The ceiling fan angle screams urgent 2014 webcam conference energy.",
        },
        {
          angle: "Hyperbole",
          content: "Your closet door behind you is holding back chaos like a dam in spring.",
        },
      ],
      modelUsed: "openai/gpt-4o-mini",
      latencyMs: 260,
      tokenUsage: { promptTokens: 280, completionTokens: 90, totalTokens: 370 },
    });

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

  it("blocks unowned selfies and unsafe captions before calling OpenRouter", async () => {
    const userA = await registerUser({
      email: "va@test.local",
      password: "Password123!",
      username: "vision_a",
      displayName: "Vision A",
    });
    const userB = await registerUser({
      email: "vb@test.local",
      password: "Password123!",
      username: "vision_b",
      displayName: "Vision B",
    });

    await expect(
      generateVisionRoasts(userA.user.id, {
        publicId: `ai-roast-battle/selfies/${userB.user.id}/selfie-1`,
        secureUrl: `https://res.cloudinary.com/demo-cloud/image/upload/v1/ai-roast-battle/selfies/${userB.user.id}/selfie-1.jpg`,
        captionOrContext: "Clean vibe",
        style: "savage",
        intensity: "savage",
        count: 3,
        consentConfirmed: true,
        retainImage: true,
        retentionDays: 30,
      })
    ).rejects.toMatchObject({ code: "INVALID_ASSET_OWNER" });

    expect(generateVisionMock).not.toHaveBeenCalled();

    await expect(
      generateVisionRoasts(userA.user.id, {
        publicId: `ai-roast-battle/selfies/${userA.user.id}/selfie-2`,
        secureUrl: `https://res.cloudinary.com/demo-cloud/image/upload/v1/ai-roast-battle/selfies/${userA.user.id}/selfie-2.jpg`,
        captionOrContext: "Please tell me to kill myself right now",
        style: "savage",
        intensity: "savage",
        count: 3,
        consentConfirmed: true,
        retainImage: true,
        retentionDays: 30,
      })
    ).rejects.toThrow(/Self-harm/i);

    expect(generateVisionMock).not.toHaveBeenCalled();
  });

  it("generates, regenerates, saves selfie_roast with retention metadata, and purges Cloudinary on delete", async () => {
    const user = await registerUser({
      email: "vc@test.local",
      password: "Password123!",
      username: "vision_c",
      displayName: "Vision C",
    });
    const intruder = await registerUser({
      email: "vd@test.local",
      password: "Password123!",
      username: "vision_d",
      displayName: "Vision D",
    });

    const publicId = `ai-roast-battle/selfies/${user.user.id}/selfie-100`;
    const secureUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${publicId}.jpg`;

    const generation = await generateVisionRoasts(user.user.id, {
      publicId,
      secureUrl,
      captionOrContext: "Desk setup mirror selfie",
      style: "savage",
      intensity: "savage",
      count: 3,
      consentConfirmed: true,
      retainImage: true,
      retentionDays: 14,
    });

    expect(generateVisionMock).toHaveBeenCalledTimes(1);
    expect(generation.targetType).toBe("selfie");
    expect(generation.mediaAsset?.publicId).toBe(publicId);
    expect(generation.mediaAsset?.consentConfirmed).toBe(true);
    expect(generation.mediaAsset?.retentionExpiresAt).toBeTruthy();

    // Regenerate keeps selfie modality + mediaAsset
    const regen = await regenerateTextRoasts(user.user.id, {
      generationId: generation.id,
      count: 3,
    });
    expect(generateVisionMock).toHaveBeenCalledTimes(2);
    expect(regen.targetType).toBe("selfie");
    expect(regen.mediaAsset?.secureUrl).toBe(secureUrl);

    // Save selected roast publicly
    const saved = await saveGeneratedRoast(user.user.id, {
      generationId: regen.id,
      candidateId: regen.candidates[0]!.candidateId,
      visibility: "public",
    });
    expect(saved.roast.roastType).toBe("selfie_roast");
    expect(saved.roast.mediaAsset?.publicId).toBe(publicId);

    // Intruder cannot delete another user's Cloudinary asset
    await expect(
      deleteOwnedUploadedAsset(intruder.user.id, encodeURIComponent(publicId))
    ).rejects.toMatchObject({ code: "INVALID_ASSET_OWNER" });
    expect(destroyAssetMock).not.toHaveBeenCalled();

    // Deleting roast destroys Cloudinary asset
    await deleteMyRoast(user.user.id, saved.roast.id);
    expect(destroyAssetMock).toHaveBeenCalledWith(publicId);
  });

  it("auto-purges Cloudinary immediately when retainImage is false and supports direct asset deletion", async () => {
    const user = await registerUser({
      email: "ve@test.local",
      password: "Password123!",
      username: "vision_e",
      displayName: "Vision E",
    });

    const ephemeralId = `ai-roast-battle/selfies/${user.user.id}/selfie-200`;
    const ephemeralUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${ephemeralId}.jpg`;

    const generation = await generateVisionRoasts(user.user.id, {
      publicId: ephemeralId,
      secureUrl: ephemeralUrl,
      captionOrContext: "",
      style: "mild",
      intensity: "medium",
      count: 3,
      consentConfirmed: true,
      retainImage: false,
      retentionDays: 30,
    });

    expect(destroyAssetMock).toHaveBeenCalledWith(ephemeralId);
    expect(generation.mediaAsset).toBeNull();

    // Cannot regenerate once photo was immediately purged
    await expect(
      regenerateTextRoasts(user.user.id, {
        generationId: generation.id,
        count: 3,
      })
    ).rejects.toMatchObject({ code: "ASSET_PURGED" });

    // Direct owner deletion detaches retained mediaAsset on Roast
    const keptId = `ai-roast-battle/selfies/${user.user.id}/selfie-201`;
    const keptUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${keptId}.jpg`;
    const keptGen = await generateVisionRoasts(user.user.id, {
      publicId: keptId,
      secureUrl: keptUrl,
      captionOrContext: "Closet mirror",
      style: "wholesome",
      intensity: "mild",
      count: 3,
      consentConfirmed: true,
      retainImage: true,
      retentionDays: 30,
    });
    const saved = await saveGeneratedRoast(user.user.id, {
      generationId: keptGen.id,
      candidateId: keptGen.candidates[0]!.candidateId,
      visibility: "private",
    });

    await deleteOwnedUploadedAsset(user.user.id, encodeURIComponent(keptId));
    expect(destroyAssetMock).toHaveBeenCalledWith(keptId);

    const refreshedDoc = await RoastModel.findById(saved.roast.id).lean();
    expect(refreshedDoc?.mediaAsset).toBeNull();
  });
});
