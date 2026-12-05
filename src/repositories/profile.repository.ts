import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { computeWinRate, type RoastStyle } from "@/lib/scoring";
import {
  ProfileModel,
  type ProfileDocument,
  type ProfileVisibility,
} from "@/models/profile.model";

export interface ProfileStatsDTO {
  totalRoastsReceived: number;
  totalRoastsCreated: number;
  battleWins: number;
  battleLosses: number;
  battleDraws: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
  allTimePoints: number;
  seasonPoints: number;
}

export interface ProfileDTO {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  avatarPublicId: string | null;
  roastPreference: RoastStyle;
  privacy: {
    profileVisibility: ProfileVisibility;
    allowRandomBattles: boolean;
    allowFriendChallenges: boolean;
    showBattleHistory: boolean;
  };
  stats: ProfileStatsDTO;
  rankTier: string;
  title: string;
  badges: string[];
  createdAt: string;
}

function toProfileDTO(doc: ProfileDocument & { createdAt?: Date }): ProfileDTO {
  const stats = doc.stats ?? {
    totalRoastsReceived: 0,
    totalRoastsCreated: 0,
    battleWins: 0,
    battleLosses: 0,
    battleDraws: 0,
    currentStreak: 0,
    bestStreak: 0,
    allTimePoints: 0,
    seasonPoints: 0,
  };

  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    displayName: doc.displayName,
    bio: doc.bio ?? "",
    avatarUrl: doc.avatarUrl ?? null,
    avatarPublicId: doc.avatarPublicId ?? null,
    roastPreference: doc.roastPreference,
    privacy: {
      profileVisibility: doc.privacy?.profileVisibility ?? "public",
      allowRandomBattles: doc.privacy?.allowRandomBattles ?? true,
      allowFriendChallenges: doc.privacy?.allowFriendChallenges ?? true,
      showBattleHistory: doc.privacy?.showBattleHistory ?? true,
    },
    stats: {
      ...stats,
      winRate: computeWinRate(
        stats.battleWins,
        stats.battleLosses,
        stats.battleDraws
      ),
    },
    rankTier: doc.rankTier,
    title: doc.title,
    badges: doc.badges ?? [],
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class ProfileRepository {
  async findByUserId(userId: string): Promise<ProfileDTO | null> {
    if (!mongoose.isValidObjectId(userId)) return null;
    await connectMongoose();
    const doc = await ProfileModel.findOne({ userId }).lean();
    return doc ? toProfileDTO(doc as ProfileDocument & { createdAt?: Date }) : null;
  }

  async findByUsername(username: string): Promise<ProfileDTO | null> {
    await connectMongoose();
    const doc = await ProfileModel.findOne({
      usernameLower: username.trim().toLowerCase(),
    }).lean();
    return doc ? toProfileDTO(doc as ProfileDocument & { createdAt?: Date }) : null;
  }

  async createProfile(input: {
    userId: string;
    username: string;
    displayName: string;
  }): Promise<ProfileDTO> {
    await connectMongoose();
    const created = await ProfileModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      username: input.username.trim(),
      usernameLower: input.username.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      bio: "",
      roastPreference: "savage",
      rankTier: "Kindling",
      title: "Fresh Meat",
      badges: [],
    });
    return toProfileDTO(created.toObject() as ProfileDocument & { createdAt?: Date });
  }

  async updateByUserId(
    userId: string,
    patch: {
      displayName: string;
      bio: string;
      roastPreference: RoastStyle;
      privacy: {
        profileVisibility: ProfileVisibility;
        allowRandomBattles: boolean;
        allowFriendChallenges: boolean;
        showBattleHistory: boolean;
      };
    }
  ): Promise<ProfileDTO | null> {
    if (!mongoose.isValidObjectId(userId)) return null;
    await connectMongoose();
    const updated = await ProfileModel.findOneAndUpdate(
      { userId },
      {
        $set: {
          displayName: patch.displayName,
          bio: patch.bio,
          roastPreference: patch.roastPreference,
          privacy: patch.privacy,
        },
      },
      { new: true, runValidators: true }
    ).lean();

    return updated
      ? toProfileDTO(updated as ProfileDocument & { createdAt?: Date })
      : null;
  }

  async swapAvatarByUserId(
    userId: string,
    avatar: { avatarUrl: string | null; avatarPublicId: string | null }
  ): Promise<{ profile: ProfileDTO | null; previousPublicId: string | null }> {
    if (!mongoose.isValidObjectId(userId)) {
      return { profile: null, previousPublicId: null };
    }
    await connectMongoose();
    const existing = await ProfileModel.findOneAndUpdate(
      { userId },
      {
        $set: {
          avatarUrl: avatar.avatarUrl,
          avatarPublicId: avatar.avatarPublicId,
        },
      },
      { new: false }
    ).lean();

    if (!existing) {
      return { profile: null, previousPublicId: null };
    }

    const updated = await this.findByUserId(userId);
    return {
      profile: updated,
      previousPublicId: existing.avatarPublicId ?? null,
    };
  }
}

export const profileRepository = new ProfileRepository();
