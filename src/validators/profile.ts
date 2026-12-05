import { z } from "zod";
import { ROAST_STYLES } from "@/lib/scoring";
import { PROFILE_VISIBILITIES } from "@/models/profile.model";

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(40, "Display name must be at most 40 characters"),
  bio: z
    .string()
    .trim()
    .max(150, "Bio must be at most 150 characters")
    .default(""),
  roastPreference: z.enum(ROAST_STYLES),
  privacy: z.object({
    profileVisibility: z.enum(PROFILE_VISIBILITIES),
    allowRandomBattles: z.boolean(),
    allowFriendChallenges: z.boolean(),
    showBattleHistory: z.boolean(),
  }),
});

export const avatarUploadSignSchema = z.object({
  purpose: z.literal("avatar"),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileSizeBytes: z
    .number()
    .int()
    .positive()
    .max(2 * 1024 * 1024, "Avatar file must be 2 MB or smaller"),
});

export const updateAvatarSchema = z.object({
  secureUrl: z.string().url("Valid Cloudinary image URL is required"),
  publicId: z.string().trim().min(1).max(200),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AvatarUploadSignInput = z.infer<typeof avatarUploadSignSchema>;
export type UpdateAvatarInput = z.infer<typeof updateAvatarSchema>;
