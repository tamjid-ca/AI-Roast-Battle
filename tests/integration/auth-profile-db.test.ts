import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { consumeRateLimit } from "@/lib/rate-limit";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { UserModel } from "@/models/user.model";
import { registerUser, verifyUserCredentials } from "@/services/auth.service";
import {
  getPublicProfile,
  updateMyAvatar,
  updateMyProfile,
} from "@/services/profile.service";

const { destroyMock } = vi.hoisted(() => ({
  destroyMock: vi.fn(async () => ({ result: "ok" })),
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    utils: {
      api_sign_request: vi.fn(() => "mock-signature"),
    },
    uploader: {
      destroy: destroyMock,
    },
  },
}));

let mongoServer: MongoMemoryServer | null = null;

describe("Auth, Profile & RateLimit MongoDB Integration", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "integration-test-secret-123456";
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "123456";
    process.env.CLOUDINARY_API_SECRET = "secret-value";

    await connectMongoose();
    await Promise.all([
      UserModel.syncIndexes(),
      ProfileModel.syncIndexes(),
      RateLimitModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    destroyMock.mockClear();
    await Promise.all([
      UserModel.deleteMany({}),
      ProfileModel.deleteMany({}),
      RateLimitModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it("registers user + profile, prevents duplicate email/username, and rolls back on username collision", async () => {
    const created = await registerUser({
      email: "ember@example.com",
      username: "Ember_One",
      password: "Password123",
    });

    expect(created.user.email).toBe("ember@example.com");
    expect(created.profile.username).toBe("Ember_One");
    expect(created.profile.rankTier).toBe("Kindling");

    await expect(
      registerUser({
        email: "EMBER@example.com",
        username: "Another_Handle",
        password: "Password123",
      })
    ).rejects.toThrow(/Email is already registered/i);

    await expect(
      registerUser({
        email: "second@example.com",
        username: "ember_one",
        password: "Password123",
      })
    ).rejects.toThrow(/Username is already taken/i);

    const userCount = await UserModel.countDocuments();
    expect(userCount).toBe(1);
  });

  it("authenticates by email or username and blocks suspended users", async () => {
    const created = await registerUser({
      email: "battle@example.com",
      username: "RoastKing",
      password: "Password123",
    });

    const byEmail = await verifyUserCredentials(
      "battle@example.com",
      "Password123"
    );
    expect(byEmail?.username).toBe("RoastKing");

    const byUsername = await verifyUserCredentials("roastking", "Password123");
    expect(byUsername?.id).toBe(created.user.id);

    const badPass = await verifyUserCredentials("roastking", "WrongPass1");
    expect(badPass).toBeNull();

    await UserModel.updateOne(
      { _id: created.user.id },
      { $set: { status: "suspended" } }
    );
    const suspended = await verifyUserCredentials("roastking", "Password123");
    expect(suspended).toBeNull();
  });

  it("updates profile, enforces followers_only privacy, and destroys replaced Cloudinary avatars", async () => {
    const { user } = await registerUser({
      email: "private@example.com",
      username: "ShadowRoaster",
      password: "Password123",
    });

    await updateMyProfile(user.id, {
      displayName: "Shadow",
      bio: "Testing dark mode privacy.",
      roastPreference: "dark",
      privacy: {
        profileVisibility: "followers_only",
        allowRandomBattles: false,
        allowFriendChallenges: true,
        showBattleHistory: false,
      },
    });

    const strangerView = await getPublicProfile("shadowroaster", null);
    expect(strangerView?.isRestricted).toBe(true);
    expect(strangerView?.profile.bio).toBe("");

    const ownerView = await getPublicProfile("shadowroaster", user.id);
    expect(ownerView?.isOwner).toBe(true);
    expect(ownerView?.isRestricted).toBe(false);
    expect(ownerView?.profile.bio).toBe("Testing dark mode privacy.");

    const firstId = `ai-roast-battle/avatars/${user.id}/avatar-1`;
    const secondId = `ai-roast-battle/avatars/${user.id}/avatar-2`;

    await updateMyAvatar(user.id, {
      publicId: firstId,
      secureUrl: `https://res.cloudinary.com/demo-cloud/image/upload/v1/${firstId}.png`,
    });
    await updateMyAvatar(user.id, {
      publicId: secondId,
      secureUrl: `https://res.cloudinary.com/demo-cloud/image/upload/v2/${secondId}.png`,
    });

    expect(destroyMock).toHaveBeenCalledTimes(1);
    expect(destroyMock).toHaveBeenCalledWith(firstId, {
      resource_type: "image",
      invalidate: true,
    });
  });

  it("enforces MongoDB TTL-backed rate limits cleanly", async () => {
    await expect(
      consumeRateLimit({
        namespace: "test:auth",
        identifier: "127.0.0.1",
        limit: 2,
        windowSeconds: 60,
      })
    ).resolves.toMatchObject({ remaining: 1 });

    await expect(
      consumeRateLimit({
        namespace: "test:auth",
        identifier: "127.0.0.1",
        limit: 2,
        windowSeconds: 60,
      })
    ).resolves.toMatchObject({ remaining: 0 });

    await expect(
      consumeRateLimit({
        namespace: "test:auth",
        identifier: "127.0.0.1",
        limit: 2,
        windowSeconds: 60,
      })
    ).rejects.toThrow(/Too many requests/i);
  });
});
