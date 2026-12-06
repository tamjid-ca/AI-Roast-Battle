import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectMongoose } from "@/lib/db/mongoose";
import { ProfileModel } from "@/models/profile.model";
import { RateLimitModel } from "@/models/rate-limit.model";
import { UserModel } from "@/models/user.model";
import { registerUser, verifyUserCredentials } from "@/services/auth.service";
import { checkSystemHealth } from "@/services/health.service";

let mongoServer: MongoMemoryServer | null = null;

describe("Phase 10 Health & Auth Security Integration", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.AUTH_SECRET = "phase10-integration-secret-123456";
    process.env.OPENROUTER_API_KEY = "sk-or-test-key";
    process.env.OPENROUTER_MODEL = "openai/gpt-4o-mini";
    process.env.OPENROUTER_VISION_MODEL = "openai/gpt-4o-mini";

    await connectMongoose();
    await Promise.all([
      UserModel.syncIndexes(),
      ProfileModel.syncIndexes(),
      RateLimitModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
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

  it("reports healthy MongoDB ping connectivity without leaking secret values", async () => {
    const report = await checkSystemHealth();

    expect(report.status).toBe("ok");
    expect(report.database.status).toBe("up");
    expect(typeof report.database.latencyMs).toBe("number");
    expect(report.config.mongodbUriConfigured).toBe(true);
    expect(report.config.authSecretConfigured).toBe(true);
    expect(report.config.aiConfigured).toBe(true);

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("phase10-integration-secret-123456");
    expect(serialized).not.toContain("sk-or-test-key");
    expect(serialized).not.toContain(process.env.MONGODB_URI ?? "");
  });

  it("reports degraded health status if AUTH_SECRET is missing", async () => {
    const prevSecret = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "short";
    try {
      const report = await checkSystemHealth();
      expect(report.status).toBe("degraded");
      expect(report.config.authSecretConfigured).toBe(false);
    } finally {
      process.env.AUTH_SECRET = prevSecret;
    }
  });

  it("enforces login brute-force throttling per identifier after threshold", async () => {
    await registerUser({
      email: "brute@example.com",
      username: "BruteGuard",
      password: "Password123",
    });

    for (let i = 0; i < 20; i++) {
      const result = await verifyUserCredentials("bruteguard", "WrongPassword1");
      expect(result).toBeNull();
    }

    await expect(
      verifyUserCredentials("bruteguard", "Password123")
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
  });
});
