import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userBlockSchema = new Schema(
  {
    blockerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    blockedId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    collection: "user_blocks",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

userBlockSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });
userBlockSchema.index({ blockedId: 1 });

export type UserBlockDocument = InferSchemaType<typeof userBlockSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const UserBlockModel: Model<UserBlockDocument> =
  (mongoose.models.UserBlock as Model<UserBlockDocument> | undefined) ??
  mongoose.model<UserBlockDocument>("UserBlock", userBlockSchema);
