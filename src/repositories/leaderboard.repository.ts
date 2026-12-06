import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { computeWinRate } from "@/lib/scoring";
import {
  LeaderboardSnapshotModel,
  type LeaderboardScope,
} from "@/models/leaderboard-snapshot.model";
import { PointLedgerModel } from "@/models/point-ledger.model";
import { ProfileModel } from "@/models/profile.model";

export interface LeaderboardEntryDTO {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  points: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  currentStreak: number;
  totalRoastsCreated: number;
  rankTier: string;
  title: string;
}

interface AggregatedLeaderboardRow {
  userId: mongoose.Types.ObjectId;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  points: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  totalRoastsCreated: number;
  rankTier: string;
  title: string;
}

interface FacetResult {
  totalCount: Array<{ count: number }>;
  entries: AggregatedLeaderboardRow[];
}

function mapAggregatedRow(
  row: AggregatedLeaderboardRow,
  rank: number
): LeaderboardEntryDTO {
  return {
    rank,
    userId: row.userId.toString(),
    username: row.username,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl ?? null,
    points: Math.max(0, row.points ?? 0),
    wins: row.wins ?? 0,
    losses: row.losses ?? 0,
    draws: row.draws ?? 0,
    winRate: computeWinRate(row.wins ?? 0, row.losses ?? 0, row.draws ?? 0),
    currentStreak: row.currentStreak ?? 0,
    totalRoastsCreated: row.totalRoastsCreated ?? 0,
    rankTier: row.rankTier,
    title: row.title,
  };
}

export class LeaderboardRepository {
  async aggregateAllTime(input: {
    page: number;
    limit: number;
  }): Promise<{ entries: LeaderboardEntryDTO[]; total: number }> {
    await connectMongoose();
    const limit = Math.min(50, Math.max(1, input.limit));
    const page = Math.max(1, input.page);
    const skip = (page - 1) * limit;

    const result = await ProfileModel.aggregate<FacetResult>([
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "userDoc",
        },
      },
      { $unwind: "$userDoc" },
      { $match: { "userDoc.status": "active" } },
      {
        $project: {
          userId: 1,
          username: 1,
          displayName: 1,
          avatarUrl: 1,
          points: { $ifNull: ["$stats.allTimePoints", 0] },
          wins: { $ifNull: ["$stats.battleWins", 0] },
          losses: { $ifNull: ["$stats.battleLosses", 0] },
          draws: { $ifNull: ["$stats.battleDraws", 0] },
          currentStreak: { $ifNull: ["$stats.currentStreak", 0] },
          totalRoastsCreated: { $ifNull: ["$stats.totalRoastsCreated", 0] },
          rankTier: 1,
          title: 1,
          createdAt: 1,
        },
      },
      {
        $sort: {
          points: -1,
          wins: -1,
          totalRoastsCreated: -1,
          createdAt: 1,
        },
      },
      {
        $facet: {
          totalCount: [{ $count: "count" }],
          entries: [{ $skip: skip }, { $limit: limit }],
        },
      },
    ]);

    const facet = result[0];
    const total = facet?.totalCount[0]?.count ?? 0;
    const entries = (facet?.entries ?? []).map((row, idx) =>
      mapAggregatedRow(row, skip + idx + 1)
    );

    return { entries, total };
  }

  async aggregateSeasonFromLedger(input: {
    seasonId: string;
    page: number;
    limit: number;
  }): Promise<{ entries: LeaderboardEntryDTO[]; total: number }> {
    if (!mongoose.isValidObjectId(input.seasonId)) {
      return { entries: [], total: 0 };
    }
    await connectMongoose();
    const limit = Math.min(50, Math.max(1, input.limit));
    const page = Math.max(1, input.page);
    const skip = (page - 1) * limit;

    const result = await PointLedgerModel.aggregate<FacetResult>([
      {
        $match: {
          seasonId: new mongoose.Types.ObjectId(input.seasonId),
        },
      },
      {
        $group: {
          _id: "$userId",
          rawPoints: { $sum: "$delta" },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "userDoc",
        },
      },
      { $unwind: "$userDoc" },
      { $match: { "userDoc.status": "active" } },
      {
        $lookup: {
          from: "profiles",
          localField: "_id",
          foreignField: "userId",
          as: "profileDoc",
        },
      },
      { $unwind: "$profileDoc" },
      {
        $project: {
          userId: "$_id",
          username: "$profileDoc.username",
          displayName: "$profileDoc.displayName",
          avatarUrl: "$profileDoc.avatarUrl",
          points: { $max: [0, "$rawPoints"] },
          wins: { $ifNull: ["$profileDoc.stats.battleWins", 0] },
          losses: { $ifNull: ["$profileDoc.stats.battleLosses", 0] },
          draws: { $ifNull: ["$profileDoc.stats.battleDraws", 0] },
          currentStreak: { $ifNull: ["$profileDoc.stats.currentStreak", 0] },
          totalRoastsCreated: {
            $ifNull: ["$profileDoc.stats.totalRoastsCreated", 0],
          },
          rankTier: "$profileDoc.rankTier",
          title: "$profileDoc.title",
          createdAt: "$profileDoc.createdAt",
        },
      },
      {
        $sort: {
          points: -1,
          wins: -1,
          totalRoastsCreated: -1,
          createdAt: 1,
        },
      },
      {
        $facet: {
          totalCount: [{ $count: "count" }],
          entries: [{ $skip: skip }, { $limit: limit }],
        },
      },
    ]);

    const facet = result[0];
    const total = facet?.totalCount[0]?.count ?? 0;
    const entries = (facet?.entries ?? []).map((row, idx) =>
      mapAggregatedRow(row, skip + idx + 1)
    );

    return { entries, total };
  }

  async findSnapshots(input: {
    scope: LeaderboardScope;
    seasonId: string | null;
    snapshotKey: string;
    page: number;
    limit: number;
  }): Promise<{ entries: LeaderboardEntryDTO[]; total: number }> {
    await connectMongoose();
    const limit = Math.min(50, Math.max(1, input.limit));
    const page = Math.max(1, input.page);
    const skip = (page - 1) * limit;

    const filter = {
      scope: input.scope,
      seasonId: input.seasonId
        ? new mongoose.Types.ObjectId(input.seasonId)
        : null,
      snapshotKey: input.snapshotKey,
    };

    const [total, docs] = await Promise.all([
      LeaderboardSnapshotModel.countDocuments(filter),
      LeaderboardSnapshotModel.find(filter)
        .sort({ rank: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return {
      total,
      entries: docs.map((doc) => ({
        rank: doc.rank,
        userId: doc.userId.toString(),
        username: doc.username,
        displayName: doc.displayName,
        avatarUrl: doc.avatarUrl ?? null,
        points: doc.points,
        wins: doc.wins,
        losses: doc.losses,
        draws: 0,
        winRate: doc.winRate,
        currentStreak: 0,
        totalRoastsCreated: 0,
        rankTier: doc.rankTier,
        title: doc.title,
      })),
    };
  }

  async saveSnapshots(input: {
    scope: LeaderboardScope;
    seasonId: string | null;
    snapshotKey: string;
    entries: LeaderboardEntryDTO[];
  }): Promise<void> {
    if (input.entries.length === 0) return;
    await connectMongoose();
    const seasonObjectId = input.seasonId
      ? new mongoose.Types.ObjectId(input.seasonId)
      : null;
    const generatedAt = new Date();

    await LeaderboardSnapshotModel.bulkWrite(
      input.entries.map((entry) => ({
        updateOne: {
          filter: {
            scope: input.scope,
            seasonId: seasonObjectId,
            snapshotKey: input.snapshotKey,
            userId: new mongoose.Types.ObjectId(entry.userId),
          },
          update: {
            $set: {
              rank: entry.rank,
              username: entry.username,
              displayName: entry.displayName,
              avatarUrl: entry.avatarUrl,
              points: entry.points,
              wins: entry.wins,
              losses: entry.losses,
              winRate: entry.winRate,
              rankTier: entry.rankTier,
              title: entry.title,
              generatedAt,
            },
          },
          upsert: true,
        },
      }))
    );
  }
}

export const leaderboardRepository = new LeaderboardRepository();
