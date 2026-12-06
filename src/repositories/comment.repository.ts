import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import { decodeTimeCursor, encodeCursor } from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  CommentModel,
  type CommentDocument,
  type CommentTargetType,
} from "@/models/comment.model";
import type { ModerationStatus } from "@/models/roast.model";

export interface CommentDTO {
  id: string;
  targetType: CommentTargetType;
  targetId: string;
  authorId: string;
  content: string;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

function toCommentDTO(
  doc: CommentDocument & { createdAt?: Date }
): CommentDTO {
  return {
    id: doc._id.toString(),
    targetType: doc.targetType,
    targetId: doc.targetId.toString(),
    authorId: doc.authorId.toString(),
    content: doc.content,
    moderationStatus: doc.moderationStatus,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class CommentRepository {
  async createComment(input: {
    targetType: CommentTargetType;
    targetId: string;
    authorId: string;
    content: string;
  }): Promise<CommentDTO> {
    await connectMongoose();
    const created = await CommentModel.create({
      targetType: input.targetType,
      targetId: new mongoose.Types.ObjectId(input.targetId),
      authorId: new mongoose.Types.ObjectId(input.authorId),
      content: input.content,
      moderationStatus: "active",
    });

    return toCommentDTO(
      created.toObject() as CommentDocument & { createdAt?: Date }
    );
  }

  async findActiveById(commentId: string): Promise<CommentDTO | null> {
    if (!mongoose.isValidObjectId(commentId)) return null;
    await connectMongoose();
    const doc = await CommentModel.findOne({
      _id: commentId,
      moderationStatus: "active",
    }).lean();
    return doc
      ? toCommentDTO(doc as CommentDocument & { createdAt?: Date })
      : null;
  }

  async listByTarget(input: {
    targetType: CommentTargetType;
    targetId: string;
    cursor?: string;
    limit: number;
    excludeAuthorIds?: string[];
  }): Promise<{
    items: CommentDTO[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    if (!mongoose.isValidObjectId(input.targetId)) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    await connectMongoose();
    const limit = Math.min(30, Math.max(1, input.limit));
    const excludedObjectIds = (input.excludeAuthorIds ?? [])
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const andConditions: FilterQuery<CommentDocument>[] = [
      {
        targetType: input.targetType,
        targetId: new mongoose.Types.ObjectId(input.targetId),
        moderationStatus: "active",
      },
    ];

    if (excludedObjectIds.length > 0) {
      andConditions.push({ authorId: { $nin: excludedObjectIds } });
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

    const docs = await CommentModel.find(
      andConditions.length === 1 ? andConditions[0]! : { $and: andConditions }
    )
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const items = docs
      .slice(0, limit)
      .map((doc) => toCommentDTO(doc as CommentDocument & { createdAt?: Date }));

    const last = items[items.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null;

    return { items, nextCursor, hasMore };
  }

  async setModerationStatus(
    commentId: string,
    status: ModerationStatus
  ): Promise<CommentDTO | null> {
    if (!mongoose.isValidObjectId(commentId)) return null;
    await connectMongoose();
    const updated = await CommentModel.findByIdAndUpdate(
      commentId,
      { $set: { moderationStatus: status } },
      { new: true }
    ).lean();
    return updated
      ? toCommentDTO(updated as CommentDocument & { createdAt?: Date })
      : null;
  }
}

export const commentRepository = new CommentRepository();
