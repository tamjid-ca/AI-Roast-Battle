import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const PARTICIPANT_ROLES = [
  "challenger",
  "opponent",
  "participant",
] as const;
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number];

export const PARTICIPANT_INVITE_STATUSES = [
  "pending",
  "accepted",
  "declined",
] as const;
export type ParticipantInviteStatus =
  (typeof PARTICIPANT_INVITE_STATUSES)[number];

export const PARTICIPANT_RESULTS = [
  "pending",
  "win",
  "loss",
  "draw",
] as const;
export type ParticipantResult = (typeof PARTICIPANT_RESULTS)[number];

const voteCountsSchema = new Schema(
  {
    fire: { type: Number, default: 0, min: 0 },
    mid: { type: Number, default: 0, min: 0 },
    trash: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const battleParticipantSchema = new Schema(
  {
    battleId: {
      type: Schema.Types.ObjectId,
      ref: "Battle",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: PARTICIPANT_ROLES,
      required: true,
    },
    inviteStatus: {
      type: String,
      enum: PARTICIPANT_INVITE_STATUSES,
      default: "pending",
      required: true,
    },
    submittedBio: {
      type: String,
      trim: true,
      default: null,
      maxlength: 240,
    },
    useProfileInfo: {
      type: Boolean,
      default: false,
      required: true,
    },
    hasSubmitted: {
      type: Boolean,
      default: false,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    roastId: {
      type: Schema.Types.ObjectId,
      ref: "Roast",
      default: null,
    },
    roastAngle: {
      type: String,
      trim: true,
      default: null,
      maxlength: 60,
    },
    roastContent: {
      type: String,
      trim: true,
      default: null,
      maxlength: 420,
    },
    voteCounts: {
      type: voteCountsSchema,
      default: () => ({ fire: 0, mid: 0, trash: 0 }),
    },
    battleVoteScore: {
      type: Number,
      default: 0,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
    },
    result: {
      type: String,
      enum: PARTICIPANT_RESULTS,
      default: "pending",
      required: true,
    },
  },
  {
    collection: "battle_participants",
    timestamps: true,
  }
);

battleParticipantSchema.index({ battleId: 1, userId: 1 }, { unique: true });
battleParticipantSchema.index({ userId: 1, createdAt: -1 });

export type BattleParticipantDocument = InferSchemaType<
  typeof battleParticipantSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const BattleParticipantModel: Model<BattleParticipantDocument> =
  (mongoose.models.BattleParticipant as
    | Model<BattleParticipantDocument>
    | undefined) ??
  mongoose.model<BattleParticipantDocument>(
    "BattleParticipant",
    battleParticipantSchema
  );
