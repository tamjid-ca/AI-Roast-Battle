import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const followSchema = new Schema(
  {
    followerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    followingId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    collection: "follows",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

followSchema.index({ followerId: 1, followingId: 1 }, { unique: true });
followSchema.index({ followingId: 1, createdAt: -1 });
followSchema.index({ followerId: 1, createdAt: -1 });

export type FollowDocument = InferSchemaType<typeof followSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const FollowModel: Model<FollowDocument> =
  (mongoose.models.Follow as Model<FollowDocument> | undefined) ??
  mongoose.model<FollowDocument>("Follow", followSchema);
