import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";

export interface HealthCheckReport {
  status: "ok" | "degraded";
  timestamp: string;
  uptimeSeconds: number;
  database: {
    status: "up" | "down";
    latencyMs: number | null;
  };
  config: {
    mongodbUriConfigured: boolean;
    authSecretConfigured: boolean;
    aiConfigured: boolean;
    cloudinaryConfigured: boolean;
    oauthGoogleConfigured: boolean;
  };
  aiModels: {
    text: string;
    vision: string;
  };
}

/** Probe MongoDB connectivity and non-secret runtime readiness flags. */
export async function checkSystemHealth(): Promise<HealthCheckReport> {
  const mongodbUriConfigured = Boolean(process.env.MONGODB_URI?.trim());
  const authSecretConfigured =
    typeof process.env.AUTH_SECRET === "string" &&
    process.env.AUTH_SECRET.trim().length >= 16;
  const aiConfigured = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const cloudinaryConfigured = Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
  const oauthGoogleConfigured = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() &&
      process.env.AUTH_GOOGLE_SECRET?.trim()
  );

  let dbStatus: "up" | "down" = "down";
  let latencyMs: number | null = null;

  if (mongodbUriConfigured) {
    const start = Date.now();
    try {
      await connectMongoose();
      const db = mongoose.connection.db;
      if (db) {
        await db.admin().ping();
        dbStatus = "up";
        latencyMs = Date.now() - start;
      }
    } catch {
      dbStatus = "down";
      latencyMs = Date.now() - start;
    }
  }

  const healthy = dbStatus === "up" && authSecretConfigured;

  return {
    status: healthy ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: dbStatus,
      latencyMs,
    },
    config: {
      mongodbUriConfigured,
      authSecretConfigured,
      aiConfigured,
      cloudinaryConfigured,
      oauthGoogleConfigured,
    },
    aiModels: {
      text: process.env.OPENROUTER_MODEL?.trim() || "openai/gpt-4o-mini",
      vision:
        process.env.OPENROUTER_VISION_MODEL?.trim() || "openai/gpt-4o-mini",
    },
  };
}
