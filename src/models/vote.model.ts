import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const VOTE_TARGET_TYPES = ["roast", "battle"] as const;
export type VoteTargetType = (typeof VOTE_TARGET_TYPES)[number];

export const VOTE_REACTIONS = ["fire", "mid", "trash"] as const;
export type VoteReaction = (typeof VOTE_REACTIONS)[number];

const voteSchema = new Schema(
  {
    voterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: VOTE_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    votedParticipantUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reaction: {
      type: String,
      enum: VOTE_REACTIONS,
      required: true,
    },
    weight: {
      type: Number,
      required: true,
    },
    pointsGranted: {
      type: Number,
      required: true,
    },
  },
  {
    collection: "votes",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

voteSchema.index(
  { voterId: 1, targetType: 1, targetId: 1 },
  { unique: true }
);
voteSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export type VoteDocument = InferSchemaType<typeof voteSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const VoteModel: Model<VoteDocument> =
  (mongoose.models.Vote as Model<VoteDocument> | undefined) ??
  mongoose.model<VoteDocument>("Vote", voteSchema);
