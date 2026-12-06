import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const POINT_LEDGER_REASONS = [
  "vote_received_fire",
  "vote_received_mid",
  "vote_received_trash",
  "roast_published",
  "battle_win",
  "battle_draw",
  "battle_participation",
  "streak_bonus",
  "daily_roast_bonus",
  "revenge_roast_bonus",
  "moderation_penalty",
] as const;
export type PointLedgerReason = (typeof POINT_LEDGER_REASONS)[number];

export const POINT_SOURCE_TYPES = [
  "vote",
  "roast",
  "battle",
  "moderation",
] as const;
export type PointSourceType = (typeof POINT_SOURCE_TYPES)[number];

const pointLedgerSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    seasonId: {
      type: Schema.Types.ObjectId,
      ref: "Season",
      default: null,
    },
    delta: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      enum: POINT_LEDGER_REASONS,
      required: true,
    },
    sourceType: {
      type: String,
      enum: POINT_SOURCE_TYPES,
      required: true,
    },
    sourceId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    collection: "point_ledger",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

pointLedgerSchema.index({ idempotencyKey: 1 }, { unique: true });
pointLedgerSchema.index({ userId: 1, createdAt: -1 });
pointLedgerSchema.index({ seasonId: 1, userId: 1 });

export type PointLedgerDocument = InferSchemaType<typeof pointLedgerSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PointLedgerModel: Model<PointLedgerDocument> =
  (mongoose.models.PointLedger as Model<PointLedgerDocument> | undefined) ??
  mongoose.model<PointLedgerDocument>("PointLedger", pointLedgerSchema);
