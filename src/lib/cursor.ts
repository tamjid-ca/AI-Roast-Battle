import mongoose from "mongoose";
import { AppError } from "@/lib/api-response";

export interface TimeCursorPayload {
  createdAt: string;
  id: string;
}

export interface ScoreCursorPayload extends TimeCursorPayload {
  score: number;
}

export function encodeCursor(payload: TimeCursorPayload | ScoreCursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeTimeCursor(raw?: string): { createdAt: Date; id: mongoose.Types.ObjectId } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8")
    ) as Partial<TimeCursorPayload>;
    if (!parsed.createdAt || !parsed.id || !mongoose.isValidObjectId(parsed.id)) {
      throw new Error("invalid");
    }
    const date = new Date(parsed.createdAt);
    if (Number.isNaN(date.getTime())) {
      throw new Error("invalid date");
    }
    return { createdAt: date, id: new mongoose.Types.ObjectId(parsed.id) };
  } catch {
    throw new AppError("INVALID_CURSOR", "Invalid pagination cursor", 400);
  }
}

export function decodeScoreCursor(raw?: string): {
  score: number;
  createdAt: Date;
  id: mongoose.Types.ObjectId;
} | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8")
    ) as Partial<ScoreCursorPayload>;
    if (
      typeof parsed.score !== "number" ||
      !Number.isFinite(parsed.score) ||
      !parsed.createdAt ||
      !parsed.id ||
      !mongoose.isValidObjectId(parsed.id)
    ) {
      throw new Error("invalid");
    }
    const date = new Date(parsed.createdAt);
    if (Number.isNaN(date.getTime())) {
      throw new Error("invalid date");
    }
    return {
      score: parsed.score,
      createdAt: date,
      id: new mongoose.Types.ObjectId(parsed.id),
    };
  } catch {
    throw new AppError("INVALID_CURSOR", "Invalid pagination cursor", 400);
  }
}
