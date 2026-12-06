import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { ROAST_INTENSITIES, ROAST_STYLES } from "@/lib/scoring";

export const ROAST_TARGET_TYPES = [
  "self_bio",
  "arena_target",
  "battle",
  "selfie",
  "roulette",
  "group",
] as const;

export const ROAST_GENERATION_STATUSES = [
  "completed",
  "failed",
  "moderated",
] as const;

const generationMediaAssetSchema = new Schema(
  {
    publicId: { type: String, required: true },
    secureUrl: { type: String, required: true },
    consentConfirmed: { type: Boolean, required: true },
    retentionExpiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const candidateSchema = new Schema(
  {
    candidateId: { type: String, required: true },
    content: { type: String, required: true, maxlength: 400 },
    angle: { type: String, required: true, maxlength: 40 },
    selected: { type: Boolean, default: false, required: true },
  },
  { _id: false }
);

const roastGenerationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: ROAST_TARGET_TYPES,
      default: "self_bio",
      required: true,
    },
    targetUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    inputSummary: {
      type: String,
      required: true,
      maxlength: 400,
    },
    mediaAsset: {
      type: generationMediaAssetSchema,
      default: null,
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
    modelUsed: {
      type: String,
      required: true,
    },
    candidates: {
      type: [candidateSchema],
      default: [],
    },
    selectedCandidateId: {
      type: String,
      default: null,
    },
    regeneratedFromId: {
      type: Schema.Types.ObjectId,
      ref: "RoastGeneration",
      default: null,
    },
    regenerationCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    tokenUsage: {
      promptTokens: { type: Number, default: 0, min: 0, required: true },
      completionTokens: { type: Number, default: 0, min: 0, required: true },
      totalTokens: { type: Number, default: 0, min: 0, required: true },
    },
    latencyMs: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    status: {
      type: String,
      enum: ROAST_GENERATION_STATUSES,
      default: "completed",
      required: true,
    },
  },
  {
    collection: "roast_generations",
    timestamps: true,
  }
);

roastGenerationSchema.index({ userId: 1, createdAt: -1 });
roastGenerationSchema.index({ status: 1, createdAt: -1 });

export type RoastGenerationDocument = InferSchemaType<
  typeof roastGenerationSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const RoastGenerationModel: Model<RoastGenerationDocument> =
  (mongoose.models.RoastGeneration as
    | Model<RoastGenerationDocument>
    | undefined) ??
  mongoose.model<RoastGenerationDocument>(
    "RoastGeneration",
    roastGenerationSchema
  );
