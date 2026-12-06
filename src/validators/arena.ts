import { z } from "zod";
import { ROAST_STYLES } from "@/lib/scoring";
import {
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
} from "@/models/report.model";

export const arenaFeedQuerySchema = z.object({
  sort: z.enum(["recent", "top"]).default("recent"),
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});

export const createArenaRequestSchema = z.object({
  promptText: z
    .string()
    .trim()
    .min(10, "Give the arena at least 10 characters to roast")
    .max(300, "Hot-seat prompt must be 300 characters or fewer"),
  preferredStyle: z.enum(ROAST_STYLES).default("savage"),
});

export const submitArenaRoastSchema = z.object({
  content: z
    .string()
    .trim()
    .min(10, "Roast must be at least 10 characters")
    .max(400, "Roast must be 400 characters or fewer"),
  style: z.enum(ROAST_STYLES).default("savage"),
});

export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(500, "Comment must be 500 characters or fewer"),
});

export const createReportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: z.string().trim().min(1, "Target ID is required"),
  reason: z.enum(REPORT_REASONS),
  details: z
    .string()
    .trim()
    .max(400, "Details must be 400 characters or fewer")
    .default(""),
});

export const resolveReportSchema = z.object({
  action: z.enum([
    "dismiss",
    "hide_content",
    "remove_content",
    "suspend_user",
  ]),
  resolutionNote: z
    .string()
    .trim()
    .max(400, "Resolution note must be 400 characters or fewer")
    .default(""),
});

export const adminReportQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES).default("pending"),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export type ArenaFeedQuery = z.infer<typeof arenaFeedQuerySchema>;
export type CreateArenaRequestInput = z.infer<typeof createArenaRequestSchema>;
export type SubmitArenaRoastInput = z.infer<typeof submitArenaRoastSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
