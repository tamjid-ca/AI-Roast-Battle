import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { ROAST_STYLES } from "@/lib/scoring";

export const PROFILE_VISIBILITIES = ["public", "followers_only"] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

const profileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-zA-Z0-9_]+$/,
    },
    usernameLower: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 40,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    avatarPublicId: {
      type: String,
      default: null,
    },
    roastPreference: {
      type: String,
      enum: ROAST_STYLES,
      default: "savage",
      required: true,
    },
    privacy: {
      profileVisibility: {
        type: String,
        enum: PROFILE_VISIBILITIES,
        default: "public",
        required: true,
      },
      allowRandomBattles: { type: Boolean, default: true, required: true },
      allowFriendChallenges: { type: Boolean, default: true, required: true },
      showBattleHistory: { type: Boolean, default: true, required: true },
    },
    stats: {
      totalRoastsReceived: { type: Number, default: 0, min: 0, required: true },
      totalRoastsCreated: { type: Number, default: 0, min: 0, required: true },
      battleWins: { type: Number, default: 0, min: 0, required: true },
      battleLosses: { type: Number, default: 0, min: 0, required: true },
      battleDraws: { type: Number, default: 0, min: 0, required: true },
      currentStreak: { type: Number, default: 0, min: 0, required: true },
      bestStreak: { type: Number, default: 0, min: 0, required: true },
      allTimePoints: { type: Number, default: 0, min: 0, required: true },
      seasonPoints: { type: Number, default: 0, min: 0, required: true },
    },
    rankTier: {
      type: String,
      default: "Kindling",
      required: true,
    },
    title: {
      type: String,
      default: "Fresh Meat",
      required: true,
    },
    badges: {
      type: [String],
      default: [],
    },
  },
  {
    collection: "profiles",
    timestamps: true,
  }
);

profileSchema.index({ userId: 1 }, { unique: true });
profileSchema.index({ usernameLower: 1 }, { unique: true });
profileSchema.index({ "stats.allTimePoints": -1 });
profileSchema.index({ "stats.seasonPoints": -1 });

export type ProfileDocument = InferSchemaType<typeof profileSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProfileModel: Model<ProfileDocument> =
  (mongoose.models.Profile as Model<ProfileDocument> | undefined) ??
  mongoose.model<ProfileDocument>("Profile", profileSchema);
