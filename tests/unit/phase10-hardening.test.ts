import { describe, expect, it } from "vitest";
import { ZodError, z } from "zod";
import robots from "@/app/robots";
import { AppError, handleApiError, parseJsonBody } from "@/lib/api-response";
import { assertOwnedUploadAsset } from "@/lib/cloudinary";
import { getSiteUrl } from "@/lib/site-url";

describe("Phase 10 Security & Hardening Unit Tests", () => {
  it("parses valid JSON bodies and rejects malformed JSON with 400 INVALID_JSON", async () => {
    const validReq = new Request("http://localhost:3000/api/test", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
      headers: { "Content-Type": "application/json" },
    });
    await expect(parseJsonBody(validReq)).resolves.toEqual({ ok: true });

    const brokenReq = new Request("http://localhost:3000/api/test", {
      method: "POST",
      body: "{bad json",
      headers: { "Content-Type": "application/json" },
    });
    await expect(parseJsonBody(brokenReq)).rejects.toMatchObject({
      code: "INVALID_JSON",
      status: 400,
    });
  });

  it("maps SyntaxError, CastError, ZodError, duplicate keys, and unknown errors safely", async () => {
    const syntaxRes = handleApiError(new SyntaxError("Unexpected token"));
    expect(syntaxRes.status).toBe(400);
    await expect(syntaxRes.json()).resolves.toMatchObject({
      error: { code: "INVALID_JSON" },
    });

    const castErr = Object.assign(new Error("Cast to ObjectId failed"), {
      name: "CastError",
    });
    const castRes = handleApiError(castErr);
    expect(castRes.status).toBe(400);
    await expect(castRes.json()).resolves.toMatchObject({
      error: { code: "INVALID_ID" },
    });

    let capturedZod: ZodError | null = null;
    try {
      z.object({ name: z.string() }).parse({ name: 123 });
    } catch (err) {
      capturedZod = err as ZodError;
    }
    const zodRes = handleApiError(capturedZod);
    expect(zodRes.status).toBe(400);
    await expect(zodRes.json()).resolves.toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const conflictRes = handleApiError({ code: 11000 });
    expect(conflictRes.status).toBe(409);

    const internalRes = handleApiError(new Error("Internal DB details"));
    expect(internalRes.status).toBe(500);
    await expect(internalRes.json()).resolves.toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong on the server",
      },
    });
  });

  it("blocks cross-user Cloudinary secureUrl spoofing and traversal characters", () => {
    const prevMongo = process.env.MONGODB_URI;
    const prevAuth = process.env.AUTH_SECRET;
    const prevCloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/unit-test";
    process.env.AUTH_SECRET = "unit-test-secret-at-least-16-chars";
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "key";
    process.env.CLOUDINARY_API_SECRET = "secret";

    try {
      expect(() =>
        assertOwnedUploadAsset({
          userId: "userA",
          purpose: "selfie",
          publicId: "ai-roast-battle/selfies/userA/selfie-1",
          secureUrl:
            "https://res.cloudinary.com/demo-cloud/image/upload/v1/ai-roast-battle/selfies/userB/selfie-2.jpg",
        })
      ).toThrow(AppError);

      expect(() =>
        assertOwnedUploadAsset({
          userId: "userA",
          purpose: "avatar",
          publicId: "ai-roast-battle/avatars/userA/avatar-1?foo=bar",
          secureUrl:
            "https://res.cloudinary.com/demo-cloud/image/upload/v1/ai-roast-battle/avatars/userA/avatar-1.png",
        })
      ).toThrow(/does not belong to your account/i);
    } finally {
      process.env.MONGODB_URI = prevMongo;
      process.env.AUTH_SECRET = prevAuth;
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = prevCloud;
      process.env.CLOUDINARY_API_KEY = prevKey;
      process.env.CLOUDINARY_API_SECRET = prevSecret;
    }
  });

  it("normalizes site URLs and keeps admin/private/api routes disallowed in robots.txt", () => {
    const prevSiteUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "not-a-valid-url";
    expect(getSiteUrl()).toBe("http://localhost:3000");

    process.env.NEXT_PUBLIC_APP_URL = "https://roastarena.example/some/path";
    expect(getSiteUrl()).toBe("https://roastarena.example");

    const rulesConfig = robots();
    expect(rulesConfig.sitemap).toBe("https://roastarena.example/sitemap.xml");
    const firstRule = Array.isArray(rulesConfig.rules)
      ? rulesConfig.rules[0]
      : rulesConfig.rules;
    expect(firstRule?.disallow).toEqual(
      expect.arrayContaining(["/api/", "/admin/", "/settings", "/profile"])
    );

    process.env.NEXT_PUBLIC_APP_URL = prevSiteUrl;
  });
});
