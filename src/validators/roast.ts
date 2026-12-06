import { z } from "zod";
import { ROAST_INTENSITIES, ROAST_STYLES } from "@/lib/scoring";

export const generateRoastSchema = z.object({
  bioOrPrompt: z
    .string()
    .trim()
    .min(10, "Give the AI at least 10 characters to work with")
    .max(400, "Prompt must be 400 characters or fewer"),
  style: z.enum(ROAST_STYLES),
  intensity: z.enum(ROAST_INTENSITIES),
  count: z.number().int().min(3).max(5).default(4),
});

export const regenerateRoastSchema = z.object({
  generationId: z.string().trim().min(1, "Generation ID is required"),
  style: z.enum(ROAST_STYLES).optional(),
  intensity: z.enum(ROAST_INTENSITIES).optional(),
  count: z.number().int().min(3).max(5).default(4),
});

export const saveRoastSchema = z.object({
  generationId: z.string().trim().min(1, "Generation ID is required"),
  candidateId: z.string().trim().min(1, "Candidate selection is required"),
  visibility: z.enum(["public", "private"]),
});

export const updateRoastVisibilitySchema = z.object({
  visibility: z.enum(["public", "private"]),
});

export const aiRoastCandidateSchema = z.object({
  content: z.string().trim().min(12).max(360),
  angle: z.string().trim().min(2).max(40),
});

export const aiRoastBatchSchema = z.object({
  roasts: z.array(aiRoastCandidateSchema).min(3).max(5),
});

export const generateVisionRoastSchema = z.object({
  publicId: z.string().trim().min(1, "Uploaded selfie publicId is required").max(220),
  secureUrl: z.string().url("Valid Cloudinary selfie URL is required").max(600),
  captionOrContext: z
    .string()
    .trim()
    .max(220, "Optional context must be 220 characters or fewer")
    .default(""),
  style: z.enum(ROAST_STYLES),
  intensity: z.enum(ROAST_INTENSITIES),
  count: z.number().int().min(3).max(5).default(4),
  consentConfirmed: z.literal(true, {
    error: "Explicit photo consent is required before vision roasting",
  }),
  retainImage: z.boolean().default(true),
  retentionDays: z.number().int().min(1).max(30).default(30),
});

export type GenerateRoastInput = z.infer<typeof generateRoastSchema>;
export type GenerateVisionRoastInput = z.infer<typeof generateVisionRoastSchema>;
export type RegenerateRoastInput = z.infer<typeof regenerateRoastSchema>;
export type SaveRoastInput = z.infer<typeof saveRoastSchema>;
export type UpdateRoastVisibilityInput = z.infer<
  typeof updateRoastVisibilitySchema
>;
export type AiRoastBatch = z.infer<typeof aiRoastBatchSchema>;
