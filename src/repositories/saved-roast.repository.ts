import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import { decodeTimeCursor, encodeCursor } from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  SavedRoastModel,
  type SavedRoastDocument,
} from "@/models/saved-roast.model";

export interface SavedRoastEdgeDTO {
  id: string;
  userId: string;
  roastId: string;
  createdAt: string;
}

function toSavedDTO(
  doc: SavedRoastDocument & { createdAt?: Date }
): SavedRoastEdgeDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    roastId: doc.roastId.toString(),
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class SavedRoastRepository {
  async saveRoast(
    userId: string,
    roastId: string
  ): Promise<{ created: boolean }> {
    if (
      !mongoose.isValidObjectId(userId) ||
      !mongoose.isValidObjectId(roastId)
    ) {
      return { created: false };
    }
    await connectMongoose();
    try {
      await SavedRoastModel.create({
        userId: new mongoose.Types.ObjectId(userId),
        roastId: new mongoose.Types.ObjectId(roastId),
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

  async unsaveRoast(
    userId: string,
    roastId: string
  ): Promise<{ removed: boolean }> {
    if (
      !mongoose.isValidObjectId(userId) ||
      !mongoose.isValidObjectId(roastId)
    ) {
      return { removed: false };
    }
    await connectMongoose();
    const res = await SavedRoastModel.deleteOne({
      userId: new mongoose.Types.ObjectId(userId),
      roastId: new mongoose.Types.ObjectId(roastId),
    });
    return { removed: res.deletedCount > 0 };
  }

  async findSavedRoastIdsMap(
    viewerUserId: string | null | undefined,
    roastIds: string[]
  ): Promise<Record<string, boolean>> {
    if (!viewerUserId || !mongoose.isValidObjectId(viewerUserId)) {
      return {};
    }
    const validIds = Array.from(
      new Set(roastIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validIds.length === 0) return {};
    await connectMongoose();

    const docs = await SavedRoastModel.find({
      userId: new mongoose.Types.ObjectId(viewerUserId),
      roastId: { $in: validIds },
    })
      .select("roastId")
      .lean();

    const map: Record<string, boolean> = {};
    for (const doc of docs) {
      map[doc.roastId.toString()] = true;
    }
    return map;
  }

  async listByUser(input: {
    userId: string;
    cursor?: string;
    limit: number;
  }): Promise<{
    items: SavedRoastEdgeDTO[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    if (!mongoose.isValidObjectId(input.userId)) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    await connectMongoose();
    const limit = Math.min(30, Math.max(1, input.limit));
    const andConditions: FilterQuery<SavedRoastDocument>[] = [
      { userId: new mongoose.Types.ObjectId(input.userId) },
    ];

    const parsed = decodeTimeCursor(input.cursor);
    if (parsed) {
      andConditions.push({
        $or: [
          { createdAt: { $lt: parsed.createdAt } },
          { createdAt: parsed.createdAt, _id: { $lt: parsed.id } },
        ],
      });
    }

    const docs = await SavedRoastModel.find(
      andConditions.length === 1 ? andConditions[0]! : { $and: andConditions }
    )
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const items = docs
      .slice(0, limit)
      .map((doc) => toSavedDTO(doc as SavedRoastDocument & { createdAt?: Date }));

    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.id })
          : null,
      hasMore,
    };
  }
}

export const savedRoastRepository = new SavedRoastRepository();
