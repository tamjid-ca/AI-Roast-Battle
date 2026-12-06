import { z } from "zod";
import { BATTLE_DEFAULTS, ROAST_INTENSITIES, ROAST_STYLES } from "@/lib/scoring";

export const BATTLE_MODES_PUBLIC = ["1v1_friend", "1v1_random"] as const;

export const createBattleSchema = z.object({
  mode: z.enum(BATTLE_MODES_PUBLIC).default("1v1_friend"),
  opponentUsername: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Username must be at least 2 characters")
    .max(24, "Username must be at most 24 characters")
    .optional(),
  topicOrPrompt: z
    .string()
    .trim()
    .min(3, "Topic or prompt must be at least 3 characters")
    .max(200, "Topic or prompt cannot exceed 200 characters")
    .default("Open 1v1 Roast Battle"),
  style: z.enum(ROAST_STYLES).default("savage"),
  intensity: z.enum(ROAST_INTENSITIES).default("savage"),
  votingDurationHours: z.coerce
    .number()
    .int()
    .min(BATTLE_DEFAULTS.minVotingDurationHours)
    .max(BATTLE_DEFAULTS.maxVotingDurationHours)
    .default(BATTLE_DEFAULTS.votingDurationHours),
});

export const respondBattleSchema = z.object({
  action: z.enum(["accept", "decline"]),
  inviteCode: z.string().trim().min(4).max(32).optional(),
});

export const submitBattleBioSchema = z
  .object({
    bio: z.string().trim().max(240, "Submission bio cannot exceed 240 characters").optional(),
    useProfileInfo: z.boolean().default(true),
  })
  .refine(
    (value) => value.useProfileInfo || (Boolean(value.bio) && value.bio!.length >= 5),
    {
      message: "Provide at least 5 characters or allow using your profile info",
      path: ["bio"],
    }
  );

export const BATTLE_FEED_STATUS_FILTERS = [
  "all",
  "pending_acceptance",
  "awaiting_submissions",
  "voting_open",
  "finalized",
] as const;

export const battleListQuerySchema = z.object({
  status: z.enum(BATTLE_FEED_STATUS_FILTERS).default("all"),
  scope: z.enum(["public", "mine"]).default("public"),
  inviteCode: z.string().trim().optional(),
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(25).default(12),
});

export const aiBattleRoastSideSchema = z.object({
  angle: z.string().trim().min(2).max(40),
  content: z.string().trim().min(12).max(380),
});

export const aiBattleRoastPairSchema = z.object({
  challengerRoast: aiBattleRoastSideSchema,
  opponentRoast: aiBattleRoastSideSchema,
});

export type CreateBattleInput = z.infer<typeof createBattleSchema>;
export type RespondBattleInput = z.infer<typeof respondBattleSchema>;
export type SubmitBattleBioInput = z.infer<typeof submitBattleBioSchema>;
export type BattleListQuery = z.infer<typeof battleListQuerySchema>;
export type AiBattleRoastPair = z.infer<typeof aiBattleRoastPairSchema>;
