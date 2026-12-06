import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const savedRoastSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    roastId: {
      type: Schema.Types.ObjectId,
      ref: "Roast",
      required: true,
    },
  },
  {
    collection: "saved_roasts",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

savedRoastSchema.index({ userId: 1, roastId: 1 }, { unique: true });
savedRoastSchema.index({ userId: 1, createdAt: -1 });

export type SavedRoastDocument = InferSchemaType<typeof savedRoastSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SavedRoastModel: Model<SavedRoastDocument> =
  (mongoose.models.SavedRoast as Model<SavedRoastDocument> | undefined) ??
  mongoose.model<SavedRoastDocument>("SavedRoast", savedRoastSchema);
