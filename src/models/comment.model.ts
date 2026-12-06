import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { MODERATION_STATUSES } from "@/models/roast.model";

export const COMMENT_TARGET_TYPES = [
  "roast",
  "battle",
  "arena_request",
] as const;
export type CommentTargetType = (typeof COMMENT_TARGET_TYPES)[number];

const commentSchema = new Schema(
  {
    targetType: {
      type: String,
      enum: COMMENT_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    parentCommentId: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 500,
    },
    moderationStatus: {
      type: String,
      enum: MODERATION_STATUSES,
      default: "active",
      required: true,
    },
  },
  {
    collection: "comments",
    timestamps: true,
  }
);

commentSchema.index({
  targetType: 1,
  targetId: 1,
  moderationStatus: 1,
  createdAt: -1,
});
commentSchema.index({ authorId: 1, createdAt: -1 });

export type CommentDocument = InferSchemaType<typeof commentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CommentModel: Model<CommentDocument> =
  (mongoose.models.Comment as Model<CommentDocument> | undefined) ??
  mongoose.model<CommentDocument>("Comment", commentSchema);
