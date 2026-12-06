import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import { decodeTimeCursor, encodeCursor } from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import { FollowModel, type FollowDocument } from "@/models/follow.model";

export interface FollowEdgeDTO {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: string;
}

function toFollowDTO(
  doc: FollowDocument & { createdAt?: Date }
): FollowEdgeDTO {
  return {
    id: doc._id.toString(),
    followerId: doc.followerId.toString(),
    followingId: doc.followingId.toString(),
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class FollowRepository {
  async createFollow(
    followerId: string,
    followingId: string
  ): Promise<{ created: boolean }> {
    if (
      !mongoose.isValidObjectId(followerId) ||
      !mongoose.isValidObjectId(followingId)
    ) {
      return { created: false };
    }
    await connectMongoose();
    try {
      await FollowModel.create({
        followerId: new mongoose.Types.ObjectId(followerId),
        followingId: new mongoose.Types.ObjectId(followingId),
      });
      return { created: true };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === 11000
      ) {
        return { created: false };
      }
      throw error;
    }
  }

  async deleteFollow(
    followerId: string,
    followingId: string
  ): Promise<{ removed: boolean }> {
    if (
      !mongoose.isValidObjectId(followerId) ||
      !mongoose.isValidObjectId(followingId)
    ) {
      return { removed: false };
    }
    await connectMongoose();
    const res = await FollowModel.deleteOne({
      followerId: new mongoose.Types.ObjectId(followerId),
      followingId: new mongoose.Types.ObjectId(followingId),
    });
    return { removed: res.deletedCount > 0 };
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    if (
      !mongoose.isValidObjectId(followerId) ||
      !mongoose.isValidObjectId(followingId)
    ) {
      return false;
    }
    await connectMongoose();
    const exists = await FollowModel.exists({
      followerId: new mongoose.Types.ObjectId(followerId),
      followingId: new mongoose.Types.ObjectId(followingId),
    });
    return Boolean(exists);
  }

  async findFollowedTargetsSet(
    followerId: string | null | undefined,
    candidateTargetIds: string[]
  ): Promise<Set<string>> {
    if (!followerId || !mongoose.isValidObjectId(followerId)) {
      return new Set();
    }
    const validTargets = Array.from(
      new Set(candidateTargetIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validTargets.length === 0) return new Set();
    await connectMongoose();

    const docs = await FollowModel.find({
      followerId: new mongoose.Types.ObjectId(followerId),
      followingId: { $in: validTargets },
    })
      .select("followingId")
      .lean();

    return new Set(docs.map((doc) => doc.followingId.toString()));
  }

  async getFollowCounts(
    userId: string
  ): Promise<{ followerCount: number; followingCount: number }> {
    if (!mongoose.isValidObjectId(userId)) {
      return { followerCount: 0, followingCount: 0 };
    }
    await connectMongoose();
    const oid = new mongoose.Types.ObjectId(userId);
    const [followerCount, followingCount] = await Promise.all([
      FollowModel.countDocuments({ followingId: oid }),
      FollowModel.countDocuments({ followerId: oid }),
    ]);
    return { followerCount, followingCount };
  }

  async listConnections(input: {
    userId: string;
    direction: "followers" | "following";
    excludeUserIds?: string[];
    cursor?: string;
    limit: number;
  }): Promise<{
    items: Array<{ edge: FollowEdgeDTO; counterpartUserId: string }>;
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    if (!mongoose.isValidObjectId(input.userId)) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    await connectMongoose();
    const limit = Math.min(30, Math.max(1, input.limit));
    const oid = new mongoose.Types.ObjectId(input.userId);
    const excluded = (input.excludeUserIds ?? [])
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const matchField =
      input.direction === "followers" ? "followingId" : "followerId";
    const counterpartField =
      input.direction === "followers" ? "followerId" : "followingId";

    const andConditions: FilterQuery<FollowDocument>[] = [{ [matchField]: oid }];
    if (excluded.length > 0) {
      andConditions.push({ [counterpartField]: { $nin: excluded } });
    }

    const parsed = decodeTimeCursor(input.cursor);
    if (parsed) {
      andConditions.push({
        $or: [
          { createdAt: { $lt: parsed.createdAt } },
          { createdAt: parsed.createdAt, _id: { $lt: parsed.id } },
        ],
      });
    }

    const docs = await FollowModel.find(
      andConditions.length === 1 ? andConditions[0]! : { $and: andConditions }
    )
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const sliced = docs.slice(0, limit).map((doc) => {
      const edge = toFollowDTO(doc as FollowDocument & { createdAt?: Date });
      return {
        edge,
        counterpartUserId:
          input.direction === "followers" ? edge.followerId : edge.followingId,
      };
    });

    const last = sliced[sliced.length - 1]?.edge;
    return {
      items: sliced,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.id })
          : null,
      hasMore,
    };
  }
}

export const followRepository = new FollowRepository();
