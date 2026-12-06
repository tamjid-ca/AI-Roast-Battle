import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { BATTLE_DEFAULTS, ROAST_INTENSITIES, ROAST_STYLES } from "@/lib/scoring";

export const BATTLE_MODES = [
  "1v1_friend",
  "1v1_random",
  "roulette",
  "group",
] as const;
export type BattleMode = (typeof BATTLE_MODES)[number];

export const BATTLE_STATUSES = [
  "pending_acceptance",
  "awaiting_submissions",
  "voting_open",
  "finalizing",
  "finalized",
  "declined",
  "cancelled",
  "expired",
] as const;
export type BattleStatus = (typeof BATTLE_STATUSES)[number];

const battleSchema = new Schema(
  {
    mode: {
      type: String,
      enum: BATTLE_MODES,
      default: "1v1_friend",
      required: true,
    },
    challengerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    opponentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    inviteCode: {
      type: String,
      trim: true,
    },
    topicOrPrompt: {
      type: String,
      trim: true,
      required: true,
      maxlength: 220,
      default: "Open 1v1 Roast Battle",
    },
    intensity: {
      type: String,
      enum: ROAST_INTENSITIES,
      default: "savage",
      required: true,
    },
    style: {
      type: String,
      enum: ROAST_STYLES,
      default: "savage",
      required: true,
    },
    status: {
      type: String,
      enum: BATTLE_STATUSES,
      default: "pending_acceptance",
      required: true,
    },
    maxParticipants: {
      type: Number,
      default: 2,
      min: 2,
      max: 8,
      required: true,
    },
    votingDurationHours: {
      type: Number,
      default: BATTLE_DEFAULTS.votingDurationHours,
      min: BATTLE_DEFAULTS.minVotingDurationHours,
      max: BATTLE_DEFAULTS.maxVotingDurationHours,
      required: true,
    },
    acceptanceExpiresAt: {
      type: Date,
      required: true,
    },
    votingStartsAt: {
      type: Date,
      default: null,
    },
    votingEndsAt: {
      type: Date,
      default: null,
    },
    finalizedAt: {
      type: Date,
      default: null,
    },
    finalizationStartedAt: {
      type: Date,
      default: null,
    },
    winnerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isDraw: {
      type: Boolean,
      default: false,
      required: true,
    },
    totalVotes: {
      type: Number,
      default: 0,
      min: 0,
    },
    commentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    seasonId: {
      type: Schema.Types.ObjectId,
      ref: "Season",
      default: null,
    },
  },
  {
    collection: "battles",
    timestamps: true,
  }
);

battleSchema.index({ status: 1, votingEndsAt: 1 });
battleSchema.index({ status: 1, createdAt: -1 });
battleSchema.index({ challengerId: 1, createdAt: -1 });
battleSchema.index({ opponentId: 1, status: 1 });
battleSchema.index({ inviteCode: 1 }, { unique: true, sparse: true });

export type BattleDocument = InferSchemaType<typeof battleSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BattleModel: Model<BattleDocument> =
  (mongoose.models.Battle as Model<BattleDocument> | undefined) ??
  mongoose.model<BattleDocument>("Battle", battleSchema);
