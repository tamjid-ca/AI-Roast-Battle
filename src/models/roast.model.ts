import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { ROAST_INTENSITIES, ROAST_STYLES } from "@/lib/scoring";

export const ROAST_TYPES = [
  "ai_solo",
  "arena_roast",
  "revenge",
  "battle_roast",
  "selfie_roast",
] as const;

export const ROAST_VISIBILITIES = ["public", "private", "battle_only"] as const;
export type RoastVisibility = (typeof ROAST_VISIBILITIES)[number];

export const MODERATION_STATUSES = [
  "active",
  "flagged",
  "hidden",
  "removed",
] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

const mediaAssetSchema = new Schema(
  {
    publicId: { type: String, required: true },
    secureUrl: { type: String, required: true },
    consentConfirmed: { type: Boolean, required: true },
    retentionExpiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const roastSchema = new Schema(
  {
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    subjectUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    roastType: {
      type: String,
      enum: ROAST_TYPES,
      default: "ai_solo",
      required: true,
    },
    arenaRequestId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    battleId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    generationId: {
      type: Schema.Types.ObjectId,
      ref: "RoastGeneration",
      default: null,
    },
    candidateId: {
      type: String,
      default: null,
    },
    parentRoastId: {
      type: Schema.Types.ObjectId,
      ref: "Roast",
      default: null,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    angle: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "Observational",
    },
    intensity: {
      type: String,
      enum: ROAST_INTENSITIES,
      required: true,
    },
    style: {
      type: String,
      enum: ROAST_STYLES,
      required: true,
    },
    isAiGenerated: {
      type: Boolean,
      default: true,
      required: true,
    },
    visibility: {
      type: String,
      enum: ROAST_VISIBILITIES,
      default: "private",
      required: true,
    },
    moderationStatus: {
      type: String,
      enum: MODERATION_STATUSES,
      default: "active",
      required: true,
    },
    mediaAsset: {
      type: mediaAssetSchema,
      default: null,
    },
    voteCounts: {
      fire: { type: Number, default: 0, min: 0, required: true },
      mid: { type: Number, default: 0, min: 0, required: true },
      trash: { type: Number, default: 0, min: 0, required: true },
      total: { type: Number, default: 0, min: 0, required: true },
    },
    score: {
      type: Number,
      default: 0,
      required: true,
    },
    commentCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    saveCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    featuredDate: {
      type: String,
      default: null,
    },
  },
  {
    collection: "roasts",
    timestamps: true,
  }
);

roastSchema.index({ visibility: 1, moderationStatus: 1, createdAt: -1 });
roastSchema.index({
  visibility: 1,
  moderationStatus: 1,
  score: -1,
  createdAt: -1,
});
roastSchema.index({ authorId: 1, visibility: 1, createdAt: -1 });
roastSchema.index({ arenaRequestId: 1, score: -1 });
roastSchema.index({ featuredDate: 1 }, { sparse: true });
roastSchema.index(
  { authorId: 1, generationId: 1, candidateId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      generationId: { $type: "objectId" },
      candidateId: { $type: "string" },
    },
  }
);

export type RoastDocument = InferSchemaType<typeof roastSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const RoastModel: Model<RoastDocument> =
  (mongoose.models.Roast as Model<RoastDocument> | undefined) ??
  mongoose.model<RoastDocument>("Roast", roastSchema);
