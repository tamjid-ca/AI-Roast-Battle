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

export type GenerateRoastInput = z.infer<typeof generateRoastSchema>;
export type RegenerateRoastInput = z.infer<typeof regenerateRoastSchema>;
export type SaveRoastInput = z.infer<typeof saveRoastSchema>;
export type UpdateRoastVisibilityInput = z.infer<
  typeof updateRoastVisibilitySchema
>;
export type AiRoastBatch = z.infer<typeof aiRoastBatchSchema>;
