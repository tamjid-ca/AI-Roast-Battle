export const REPORT_TARGET_TYPES = [
  "roast",
  "comment",
  "battle",
  "user",
  "arena_request",
] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  "hate_speech",
  "harassment",
  "violence",
  "pii_doxxing",
  "nsfw_minor",
  "spam",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = [
  "pending",
  "reviewing",
  "resolved_action_taken",
  "resolved_dismissed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MODERATION_ACTIONS = [
  "none",
  "hide_content",
  "remove_content",
  "suspend_user",
  "dismiss",
] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export const PROFILE_VISIBILITIES = ["public", "followers_only"] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export const VOTE_TARGET_TYPES = ["roast", "battle"] as const;
export type VoteTargetType = (typeof VOTE_TARGET_TYPES)[number];

export const VOTE_REACTIONS = ["fire", "mid", "trash"] as const;
export type VoteReaction = (typeof VOTE_REACTIONS)[number];

export const LEADERBOARD_SCOPES = ["all_time", "season"] as const;
export type LeaderboardScope = (typeof LEADERBOARD_SCOPES)[number];
