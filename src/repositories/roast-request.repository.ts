import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import { decodeTimeCursor, encodeCursor } from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import type { RoastStyle } from "@/lib/scoring";
import type { ModerationStatus } from "@/models/roast.model";
import {
  RoastRequestModel,
  type ArenaRequestStatus,
  type RoastRequestDocument,
} from "@/models/roast-request.model";

export interface RoastRequestDTO {
  id: string;
  userId: string;
  promptText: string;
  preferredStyle: RoastStyle;
  status: ArenaRequestStatus;
  acceptedLossAt: string | null;
  revengeRoastId: string | null;
  roastCount: number;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

function toRequestDTO(
  doc: RoastRequestDocument & { createdAt?: Date }
): RoastRequestDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    promptText: doc.promptText,
    preferredStyle: doc.preferredStyle,
    status: doc.status,
    acceptedLossAt: doc.acceptedLossAt
      ? doc.acceptedLossAt.toISOString()
      : null,
    revengeRoastId: doc.revengeRoastId
      ? doc.revengeRoastId.toString()
      : null,
    roastCount: doc.roastCount ?? 0,
    moderationStatus: doc.moderationStatus,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class RoastRequestRepository {
  async createRequest(input: {
    userId: string;
    promptText: string;
    preferredStyle: RoastStyle;
  }): Promise<RoastRequestDTO> {
    await connectMongoose();
    const created = await RoastRequestModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      promptText: input.promptText,
      preferredStyle: input.preferredStyle,
      status: "open",
      moderationStatus: "active",
    });

    return toRequestDTO(
      created.toObject() as RoastRequestDocument & { createdAt?: Date }
    );
  }

  async findActiveById(requestId: string): Promise<RoastRequestDTO | null> {
    if (!mongoose.isValidObjectId(requestId)) return null;
    await connectMongoose();
    const doc = await RoastRequestModel.findOne({
      _id: requestId,
      moderationStatus: "active",
    }).lean();
    return doc
      ? toRequestDTO(doc as RoastRequestDocument & { createdAt?: Date })
      : null;
  }

  async listOpenRequests(input: {
    cursor?: string;
    limit: number;
    excludeUserIds?: string[];
  }): Promise<{
    items: RoastRequestDTO[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    await connectMongoose();
    const limit = Math.min(30, Math.max(1, input.limit));
    const excludedObjectIds = (input.excludeUserIds ?? [])
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const andConditions: FilterQuery<RoastRequestDocument>[] = [
      { moderationStatus: "active", status: { $ne: "closed" } },
    ];

    if (excludedObjectIds.length > 0) {
      andConditions.push({ userId: { $nin: excludedObjectIds } });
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

    const docs = await RoastRequestModel.find(
      andConditions.length === 1 ? andConditions[0]! : { $and: andConditions }
    )
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const items = docs
      .slice(0, limit)
      .map((doc) =>
        toRequestDTO(doc as RoastRequestDocument & { createdAt?: Date })
      );

    const last = items[items.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null;

    return { items, nextCursor, hasMore };
  }

  async incrementRoastCount(requestId: string): Promise<void> {
    if (!mongoose.isValidObjectId(requestId)) return;
    await connectMongoose();
    await RoastRequestModel.updateOne(
      { _id: requestId },
      { $inc: { roastCount: 1 } }
    );
  }

  async setModerationStatus(
    requestId: string,
    status: ModerationStatus
  ): Promise<RoastRequestDTO | null> {
    if (!mongoose.isValidObjectId(requestId)) return null;
    await connectMongoose();
    const updated = await RoastRequestModel.findByIdAndUpdate(
      requestId,
      { $set: { moderationStatus: status } },
      { new: true }
    ).lean();
    return updated
      ? toRequestDTO(updated as RoastRequestDocument & { createdAt?: Date })
      : null;
  }

  async markLossAccepted(
    requestId: string,
    ownerUserId: string
  ): Promise<RoastRequestDTO | null> {
    if (
      !mongoose.isValidObjectId(requestId) ||
      !mongoose.isValidObjectId(ownerUserId)
    ) {
      return null;
    }
    await connectMongoose();
    const updated = await RoastRequestModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(requestId),
        userId: new mongoose.Types.ObjectId(ownerUserId),
        status: "open",
        moderationStatus: "active",
      },
      {
        $set: {
          status: "loss_accepted",
          acceptedLossAt: new Date(),
        },
      },
      { new: true }
    ).lean();

    return updated
      ? toRequestDTO(updated as RoastRequestDocument & { createdAt?: Date })
      : null;
  }

  async markRevengePosted(
    requestId: string,
    ownerUserId: string,
    revengeRoastId: string
  ): Promise<RoastRequestDTO | null> {
    if (
      !mongoose.isValidObjectId(requestId) ||
      !mongoose.isValidObjectId(ownerUserId) ||
      !mongoose.isValidObjectId(revengeRoastId)
    ) {
      return null;
    }
    await connectMongoose();
    const updated = await RoastRequestModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(requestId),
        userId: new mongoose.Types.ObjectId(ownerUserId),
        status: { $in: ["open", "loss_accepted"] },
        moderationStatus: "active",
      },
      {
        $set: {
          status: "revenge_posted",
          revengeRoastId: new mongoose.Types.ObjectId(revengeRoastId),
        },
      },
      { new: true }
    ).lean();

    return updated
      ? toRequestDTO(updated as RoastRequestDocument & { createdAt?: Date })
      : null;
  }
}

export const roastRequestRepository = new RoastRequestRepository();
