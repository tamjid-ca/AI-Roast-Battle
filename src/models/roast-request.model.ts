import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { ROAST_STYLES } from "@/lib/scoring";
import { MODERATION_STATUSES } from "@/models/roast.model";

export const ARENA_REQUEST_STATUSES = [
  "open",
  "loss_accepted",
  "revenge_posted",
  "closed",
] as const;
export type ArenaRequestStatus = (typeof ARENA_REQUEST_STATUSES)[number];

const roastRequestSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    promptText: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 300,
    },
    preferredStyle: {
      type: String,
      enum: ROAST_STYLES,
      default: "savage",
      required: true,
    },
    status: {
      type: String,
      enum: ARENA_REQUEST_STATUSES,
      default: "open",
      required: true,
    },
    acceptedLossAt: {
      type: Date,
      default: null,
    },
    revengeRoastId: {
      type: Schema.Types.ObjectId,
      ref: "Roast",
      default: null,
    },
    roastCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    moderationStatus: {
      type: String,
      enum: MODERATION_STATUSES,
      default: "active",
      required: true,
    },
  },
  {
    collection: "roast_requests",
    timestamps: true,
  }
);

roastRequestSchema.index({ moderationStatus: 1, status: 1, createdAt: -1 });
roastRequestSchema.index({ userId: 1, createdAt: -1 });

export type RoastRequestDocument = InferSchemaType<typeof roastRequestSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const RoastRequestModel: Model<RoastRequestDocument> =
  (mongoose.models.RoastRequest as Model<RoastRequestDocument> | undefined) ??
  mongoose.model<RoastRequestDocument>("RoastRequest", roastRequestSchema);
