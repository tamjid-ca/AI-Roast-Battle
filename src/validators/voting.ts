import { z } from "zod";
import { LEADERBOARD_SCOPES } from "@/models/leaderboard-snapshot.model";
import { VOTE_REACTIONS, VOTE_TARGET_TYPES } from "@/models/vote.model";

export const castVoteSchema = z
  .object({
    targetType: z.enum(VOTE_TARGET_TYPES),
    targetId: z.string().trim().min(1, "Target ID is required"),
    reaction: z.enum(VOTE_REACTIONS),
    votedParticipantUserId: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.targetType === "battle" && !data.votedParticipantUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select which battle participant you are voting for",
        path: ["votedParticipantUserId"],
      });
    }
  });

export const leaderboardQuerySchema = z.object({
  scope: z.enum(LEADERBOARD_SCOPES).default("all_time"),
  seasonSlug: z.string().trim().toLowerCase().optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export type CastVoteInput = z.infer<typeof castVoteSchema>;
export type LeaderboardQuery = z.infer<typeof leaderboardQuerySchema>;
