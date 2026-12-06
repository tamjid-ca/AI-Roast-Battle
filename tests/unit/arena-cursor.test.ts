import { describe, expect, it } from "vitest";
import {
  decodeScoreCursor,
  decodeTimeCursor,
  encodeCursor,
} from "@/lib/cursor";
import {
  createArenaRequestSchema,
  createCommentSchema,
  createReportSchema,
  resolveReportSchema,
  submitArenaRoastSchema,
} from "@/validators/arena";

describe("Arena Cursor & Validators", () => {
  it("encodes and decodes time and score cursors and rejects invalid tokens", () => {
    const id = "66f1b2c3d4e5f6a7b8c9d0e1";
    const now = "2026-12-05T10:00:00.000Z";

    const timeToken = encodeCursor({ createdAt: now, id });
    const decodedTime = decodeTimeCursor(timeToken);
    expect(decodedTime?.id.toString()).toBe(id);
    expect(decodedTime?.createdAt.toISOString()).toBe(now);

    const scoreToken = encodeCursor({ score: 42, createdAt: now, id });
    const decodedScore = decodeScoreCursor(scoreToken);
    expect(decodedScore?.score).toBe(42);
    expect(decodedScore?.id.toString()).toBe(id);

    expect(() => decodeTimeCursor("bad-cursor")).toThrow(/Invalid pagination/i);
    expect(() => decodeScoreCursor("bad-cursor")).toThrow(/Invalid pagination/i);
  });

  it("validates hot-seat requests, arena roasts, comments, and moderation payloads", () => {
    expect(
      createArenaRequestSchema.safeParse({
        promptText: "I spent $400 on espresso gear and still prefer cold brew.",
        preferredStyle: "savage",
      }).success
    ).toBe(true);

    expect(
      submitArenaRoastSchema.safeParse({
        content: "Too short",
        style: "savage",
      }).success
    ).toBe(false);

    expect(
      createCommentSchema.safeParse({ content: "  " }).success
    ).toBe(false);

    expect(
      createReportSchema.safeParse({
        targetType: "roast",
        targetId: "66f1b2c3d4e5f6a7b8c9d0e1",
        reason: "harassment",
        details: "Targeted abuse",
      }).success
    ).toBe(true);

    expect(
      resolveReportSchema.safeParse({
        action: "remove_content",
        resolutionNote: "Confirmed violation",
      }).success
    ).toBe(true);
  });
});
