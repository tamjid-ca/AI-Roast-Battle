import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const LEADERBOARD_SCOPES = ["all_time", "season"] as const;
export type LeaderboardScope = (typeof LEADERBOARD_SCOPES)[number];

const leaderboardSnapshotSchema = new Schema(
  {
    scope: {
      type: String,
      enum: LEADERBOARD_SCOPES,
      required: true,
    },
    seasonId: {
      type: Schema.Types.ObjectId,
      ref: "Season",
      default: null,
    },
    snapshotKey: {
      type: String,
      required: true,
      trim: true,
    },
    rank: {
      type: Number,
      required: true,
      min: 1,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    username: {
      type: String,
      required: true,
    },
    displayName: {
      type: String,
      required: true,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    points: {
      type: Number,
      required: true,
      min: 0,
    },
    wins: {
      type: Number,
      required: true,
      min: 0,
    },
    losses: {
      type: Number,
      required: true,
      min: 0,
    },
    winRate: {
      type: Number,
      required: true,
      min: 0,
    },
    rankTier: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    collection: "leaderboard_snapshots",
  }
);

leaderboardSnapshotSchema.index({
  scope: 1,
  seasonId: 1,
  snapshotKey: 1,
  rank: 1,
});
leaderboardSnapshotSchema.index(
  { scope: 1, seasonId: 1, snapshotKey: 1, userId: 1 },
  { unique: true }
);

export type LeaderboardSnapshotDocument = InferSchemaType<
  typeof leaderboardSnapshotSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const LeaderboardSnapshotModel: Model<LeaderboardSnapshotDocument> =
  (mongoose.models.LeaderboardSnapshot as
    | Model<LeaderboardSnapshotDocument>
    | undefined) ??
  mongoose.model<LeaderboardSnapshotDocument>(
    "LeaderboardSnapshot",
    leaderboardSnapshotSchema
  );
