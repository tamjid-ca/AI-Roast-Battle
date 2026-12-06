import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  computeWinRate,
  resolveRankForPoints,
  type RoastStyle,
} from "@/lib/scoring";
import {
  ProfileModel,
  type ProfileDocument,
  type ProfileVisibility,
} from "@/models/profile.model";
import { UserModel } from "@/models/user.model";

export interface AuthorSummaryDTO {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  rankTier: string;
  title: string;
}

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

  async recordCreatedRoast(
    userId: string,
    visibility: "public" | "private" | "battle_only"
  ): Promise<void> {
    if (!mongoose.isValidObjectId(userId)) return;
    await connectMongoose();
    const update: Record<string, unknown> = {
      $inc: { "stats.totalRoastsCreated": 1 },
    };
    if (visibility === "public") {
      update.$addToSet = { badges: "first_blood" };
    }
    await ProfileModel.updateOne({ userId }, update);
  }

  async incrementRoastsReceived(userId: string): Promise<void> {
    if (!mongoose.isValidObjectId(userId)) return;
    await connectMongoose();
    await ProfileModel.updateOne(
      { userId },
      { $inc: { "stats.totalRoastsReceived": 1 } }
    );
  }

  async findAuthorMapByUserIds(
    userIds: string[]
  ): Promise<Map<string, AuthorSummaryDTO>> {
    const validIds = Array.from(
      new Set(userIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    const map = new Map<string, AuthorSummaryDTO>();
    if (validIds.length === 0) return map;

    await connectMongoose();
    const docs = await ProfileModel.find({ userId: { $in: validIds } })
      .select("userId username displayName avatarUrl rankTier title")
      .lean();

    for (const doc of docs) {
      const id = doc.userId.toString();
      map.set(id, {
        userId: id,
        username: doc.username,
        displayName: doc.displayName,
        avatarUrl: doc.avatarUrl ?? null,
        rankTier: doc.rankTier,
        title: doc.title,
      });
    }
    return map;
  }

  async applyPointsDelta(input: {
    userId: string;
    allTimeDelta: number;
    seasonDelta: number;
    addBadges?: string[];
  }): Promise<ProfileDTO | null> {
    if (!mongoose.isValidObjectId(input.userId)) return null;
    await connectMongoose();

    // Aggregation pipeline update guarantees both point balances floor cleanly at 0.
    const updated = await ProfileModel.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(input.userId) },
      [
        {
          $set: {
            "stats.allTimePoints": {
              $max: [
                0,
                {
                  $add: [
                    { $ifNull: ["$stats.allTimePoints", 0] },
                    input.allTimeDelta,
                  ],
                },
              ],
            },
            "stats.seasonPoints": {
              $max: [
                0,
                {
                  $add: [
                    { $ifNull: ["$stats.seasonPoints", 0] },
                    input.seasonDelta,
                  ],
                },
              ],
            },
          },
        },
      ] as unknown as mongoose.UpdateQuery<ProfileDocument>,
      { new: true }
    ).lean();

    if (!updated) return null;

    const newPoints = updated.stats?.allTimePoints ?? 0;
    const rankDef = resolveRankForPoints(newPoints);
    const badgesToAdd = input.addBadges ?? [];
    const needsRankUpdate =
      updated.rankTier !== rankDef.tier || updated.title !== rankDef.title;

    if (needsRankUpdate || badgesToAdd.length > 0) {
      const updateOp: Record<string, unknown> = {};
      if (needsRankUpdate) {
        updateOp.$set = {
          rankTier: rankDef.tier,
          title: rankDef.title,
        };
      }
      if (badgesToAdd.length > 0) {
        updateOp.$addToSet = {
          badges: { $each: badgesToAdd },
        };
      }

      const synced = await ProfileModel.findOneAndUpdate(
        { userId: new mongoose.Types.ObjectId(input.userId) },
        updateOp,
        { new: true }
      ).lean();

      return synced
        ? toProfileDTO(synced as ProfileDocument & { createdAt?: Date })
        : null;
    }

    return toProfileDTO(updated as ProfileDocument & { createdAt?: Date });
  }

  async isUserActive(userId: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(userId)) return false;
    await connectMongoose();
    const user = await UserModel.findOne({
      _id: new mongoose.Types.ObjectId(userId),
      status: "active",
    })
      .select("_id")
      .lean();
    return Boolean(user);
  }

  async findRandomEligibleOpponent(input: {
    excludeUserIds: string[];
  }): Promise<ProfileDTO | null> {
    await connectMongoose();
    const excludedObjectIds = input.excludeUserIds
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const candidates = await ProfileModel.find({
      userId: { $nin: excludedObjectIds },
      "privacy.allowRandomBattles": true,
    })
      .select("userId username displayName bio avatarUrl avatarPublicId roastPreference privacy stats rankTier title badges createdAt")
      .limit(30)
      .lean();

    if (candidates.length === 0) {
      return null;
    }

    const activeUsers = await UserModel.find({
      _id: { $in: candidates.map((c) => c.userId) },
      status: "active",
    })
      .select("_id")
      .lean();

    const activeSet = new Set(activeUsers.map((u) => u._id.toString()));
    const eligible = candidates.filter((c) =>
      activeSet.has(c.userId.toString())
    );

    if (eligible.length === 0) {
      return null;
    }

    const picked = eligible[Math.floor(Math.random() * eligible.length)]!;
    return toProfileDTO(picked as ProfileDocument & { createdAt?: Date });
  }

  async incrementBattleWinStreak(userId: string): Promise<{
    currentStreak: number;
    bestStreak: number;
  } | null> {
    if (!mongoose.isValidObjectId(userId)) return null;
    await connectMongoose();

    const updated = await ProfileModel.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(userId) },
      [
        {
          $set: {
            "stats.battleWins": {
              $add: [{ $ifNull: ["$stats.battleWins", 0] }, 1],
            },
            "stats.currentStreak": {
              $add: [{ $ifNull: ["$stats.currentStreak", 0] }, 1],
            },
          },
        },
        {
          $set: {
            "stats.bestStreak": {
              $max: [
                { $ifNull: ["$stats.bestStreak", 0] },
                "$stats.currentStreak",
              ],
            },
          },
        },
      ] as unknown as mongoose.UpdateQuery<ProfileDocument>,
      { new: true }
    ).lean();

    if (!updated) return null;
    return {
      currentStreak: updated.stats?.currentStreak ?? 1,
      bestStreak: updated.stats?.bestStreak ?? 1,
    };
  }

  async recordBattleLossOrDraw(
    userId: string,
    outcome: "loss" | "draw"
  ): Promise<void> {
    if (!mongoose.isValidObjectId(userId)) return;
    await connectMongoose();
    const statField =
      outcome === "draw" ? "stats.battleDraws" : "stats.battleLosses";

    await ProfileModel.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(userId) },
      {
        $inc: { [statField]: 1 },
        $set: { "stats.currentStreak": 0 },
      }
    );
  }
}

export const profileRepository = new ProfileRepository();
