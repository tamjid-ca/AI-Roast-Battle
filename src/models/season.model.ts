import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const SEASON_STATUSES = ["upcoming", "active", "completed"] as const;
export type SeasonStatus = (typeof SEASON_STATUSES)[number];

const seasonSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: SEASON_STATUSES,
      default: "active",
      required: true,
    },
  },
  {
    collection: "seasons",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

seasonSchema.index({ slug: 1 }, { unique: true });
seasonSchema.index({ status: 1, startsAt: -1 });

export type SeasonDocument = InferSchemaType<typeof seasonSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SeasonModel: Model<SeasonDocument> =
  (mongoose.models.Season as Model<SeasonDocument> | undefined) ??
  mongoose.model<SeasonDocument>("Season", seasonSchema);
