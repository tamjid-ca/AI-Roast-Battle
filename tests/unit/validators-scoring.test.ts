import { beforeEach, describe, expect, it } from "vitest";
import {
  assertOwnedAvatarAsset,
  signUserAvatarUpload,
} from "@/lib/cloudinary";
import { computeWinRate, resolveRankForPoints } from "@/lib/scoring";
import { registerSchema } from "@/validators/auth";
import {
  avatarUploadSignSchema,
  updateProfileSchema,
} from "@/validators/profile";

describe("Auth & Profile Validators", () => {
  it("validates registration payloads and rejects weak passwords or invalid usernames", () => {
    const valid = registerSchema.safeParse({
      email: "  Roaster@Example.com ",
      username: "ember_lord_99",
      password: "Password123",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("roaster@example.com");
    }

    expect(
      registerSchema.safeParse({
        email: "roaster@example.com",
        username: "bad-handle!",
        password: "Password123",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "roaster@example.com",
        username: "good_name",
        password: "onlyletters",
      }).success
    ).toBe(false);
  });

  it("enforces 150-character bio limit and strict avatar upload limits", () => {
    expect(
      updateProfileSchema.safeParse({
        displayName: "Ember",
        bio: "a".repeat(151),
        roastPreference: "savage",
        privacy: {
          profileVisibility: "public",
          allowRandomBattles: true,
          allowFriendChallenges: true,
          showBattleHistory: true,
        },
      }).success
    ).toBe(false);

    expect(
      avatarUploadSignSchema.safeParse({
        purpose: "avatar",
        mimeType: "image/png",
        fileSizeBytes: 512_000,
      }).success
    ).toBe(true);

    expect(
      avatarUploadSignSchema.safeParse({
        purpose: "avatar",
        mimeType: "image/gif",
        fileSizeBytes: 100_000,
      }).success
    ).toBe(false);

    expect(
      avatarUploadSignSchema.safeParse({
        purpose: "avatar",
        mimeType: "image/jpeg",
        fileSizeBytes: 3 * 1024 * 1024,
      }).success
    ).toBe(false);
  });
});

describe("Centralized Scoring & Ranks", () => {
  it("maps points to the expected rank tier and computes win rates", () => {
    expect(resolveRankForPoints(0).tier).toBe("Kindling");
    expect(resolveRankForPoints(150).tier).toBe("Spark");
    expect(resolveRankForPoints(400).tier).toBe("Ember");
    expect(resolveRankForPoints(850).tier).toBe("Blaze");
    expect(resolveRankForPoints(1600).tier).toBe("Inferno");
    expect(resolveRankForPoints(3500).tier).toBe("Apex Pyromaniac");

    expect(computeWinRate(0, 0, 0)).toBe(0);
    expect(computeWinRate(3, 1, 0)).toBe(75);
  });
});

describe("Cloudinary Signature & Ownership Guards", () => {
  beforeEach(() => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/test";
    process.env.AUTH_SECRET = "test-secret-at-least-16-chars";
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "123456";
    process.env.CLOUDINARY_API_SECRET = "super-secret-value";
  });

  it("signs server-scoped avatar uploads without exposing the secret", () => {
    const signed = signUserAvatarUpload("user_123");
    expect(signed.cloudName).toBe("demo-cloud");
    expect(signed.folder).toBe("ai-roast-battle/avatars/user_123");
    expect(signed.publicId).toMatch(/^avatar-\d+-[a-f0-9-]+$/);
    expect(signed.signature).toBeTruthy();
    expect(JSON.stringify(signed)).not.toContain("super-secret-value");
  });

  it("rejects cross-user IDOR publicId or foreign Cloudinary URLs", () => {
    expect(() =>
      assertOwnedAvatarAsset({
        userId: "user_123",
        publicId: "ai-roast-battle/avatars/other_user/avatar-1",
        secureUrl:
          "https://res.cloudinary.com/demo-cloud/image/upload/v1/ai-roast-battle/avatars/other_user/avatar-1.png",
      })
    ).toThrow(/does not belong/i);

    expect(() =>
      assertOwnedAvatarAsset({
        userId: "user_123",
        publicId: "ai-roast-battle/avatars/user_123/avatar-1",
        secureUrl: "https://evil.example.com/fake.png",
      })
    ).toThrow(/Cloudinary bucket/i);

    expect(() =>
      assertOwnedAvatarAsset({
        userId: "user_123",
        publicId: "ai-roast-battle/avatars/user_123/avatar-1",
        secureUrl:
          "https://res.cloudinary.com/demo-cloud/image/upload/v1/ai-roast-battle/avatars/user_123/avatar-1.png",
      })
    ).not.toThrow();
  });
});
