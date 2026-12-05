import "server-only";
import { AppError } from "@/lib/api-response";
import { connectMongoose } from "@/lib/db/mongoose";
import { RateLimitModel } from "@/models/rate-limit.model";

export interface RateLimitInput {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Atomically increment a fixed-window counter in MongoDB and throw 429 when exceeded.
 * Uses bucketed keys + TTL index so standalone MongoDB stays race-safe without Redis.
 */
export async function consumeRateLimit({
  namespace,
  identifier,
  limit,
  windowSeconds,
}: RateLimitInput): Promise<{ remaining: number; resetAt: Date }> {
  await connectMongoose();

  const nowMs = Date.now();
  const windowMs = windowSeconds * 1000;
  const bucket = Math.floor(nowMs / windowMs);
  const resetAt = new Date((bucket + 1) * windowMs);
  const key = `${namespace}:${identifier}:${bucket}`;

  const incrementCounter = () =>
    RateLimitModel.findOneAndUpdate(
      { key },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: resetAt },
      },
      { upsert: true, new: true }
    ).lean();

  let record;
  try {
    record = await incrementCounter();
  } catch (err) {
    // Handle rare simultaneous upsert race on the first request of a bucket.
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: unknown }).code === 11000
    ) {
      record = await incrementCounter();
    } else {
      throw err;
    }
  }

  const count = record?.count ?? 1;
  if (count > limit) {
    throw new AppError(
      "RATE_LIMITED",
      "Too many requests. Please slow down and try again shortly.",
      429,
      { retryAfterSeconds: Math.max(1, Math.ceil((resetAt.getTime() - nowMs) / 1000)) }
    );
  }

  return {
    remaining: Math.max(0, limit - count),
    resetAt,
  };
}

/** Extract a safe client identifier from request headers for anonymous rate limiting. */
export function getRequestIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}
