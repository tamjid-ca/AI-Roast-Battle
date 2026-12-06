import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import { decodeTimeCursor, encodeCursor } from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  NotificationModel,
  type NotificationDocument,
  type NotificationEntityType,
  type NotificationType,
} from "@/models/notification.model";

export interface NotificationDTO {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  entityType: NotificationEntityType;
  entityId: string;
  message: string;
  linkUrl: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

function toNotificationDTO(
  doc: NotificationDocument & { createdAt?: Date }
): NotificationDTO {
  return {
    id: doc._id.toString(),
    recipientId: doc.recipientId.toString(),
    actorId: doc.actorId ? doc.actorId.toString() : null,
    type: doc.type,
    entityType: doc.entityType,
    entityId: doc.entityId.toString(),
    message: doc.message,
    linkUrl: doc.linkUrl,
    isRead: Boolean(doc.isRead),
    readAt: doc.readAt ? doc.readAt.toISOString() : null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class NotificationRepository {
  async create(input: {
    recipientId: string;
    actorId?: string | null;
    type: NotificationType;
    entityType: NotificationEntityType;
    entityId: string;
    message: string;
    linkUrl: string;
  }): Promise<NotificationDTO> {
    await connectMongoose();
    const created = await NotificationModel.create({
      recipientId: new mongoose.Types.ObjectId(input.recipientId),
      actorId:
        input.actorId && mongoose.isValidObjectId(input.actorId)
          ? new mongoose.Types.ObjectId(input.actorId)
          : null,
      type: input.type,
      entityType: input.entityType,
      entityId: new mongoose.Types.ObjectId(input.entityId),
      message: input.message.slice(0, 240),
      linkUrl: input.linkUrl.slice(0, 200),
      isRead: false,
      readAt: null,
    });

    return toNotificationDTO(
      created.toObject() as NotificationDocument & { createdAt?: Date }
    );
  }

  async countUnread(recipientId: string): Promise<number> {
    if (!mongoose.isValidObjectId(recipientId)) return 0;
    await connectMongoose();
    return NotificationModel.countDocuments({
      recipientId: new mongoose.Types.ObjectId(recipientId),
      isRead: false,
    });
  }

  async listByRecipient(input: {
    recipientId: string;
    filter: "all" | "unread";
    cursor?: string;
    limit: number;
  }): Promise<{
    items: NotificationDTO[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    if (!mongoose.isValidObjectId(input.recipientId)) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    await connectMongoose();
    const limit = Math.min(30, Math.max(1, input.limit));

    const andConditions: FilterQuery<NotificationDocument>[] = [
      { recipientId: new mongoose.Types.ObjectId(input.recipientId) },
    ];
    if (input.filter === "unread") {
      andConditions.push({ isRead: false });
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

    const docs = await NotificationModel.find(
      andConditions.length === 1 ? andConditions[0]! : { $and: andConditions }
    )
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const items = docs
      .slice(0, limit)
      .map((doc) =>
        toNotificationDTO(doc as NotificationDocument & { createdAt?: Date })
      );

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

  async markRead(input: {
    recipientId: string;
    markAll?: boolean;
    notificationIds?: string[];
  }): Promise<number> {
    if (!mongoose.isValidObjectId(input.recipientId)) return 0;
    await connectMongoose();

    const filter: FilterQuery<NotificationDocument> = {
      recipientId: new mongoose.Types.ObjectId(input.recipientId),
      isRead: false,
    };

    if (!input.markAll) {
      const validIds = (input.notificationIds ?? [])
        .filter((id) => mongoose.isValidObjectId(id))
        .map((id) => new mongoose.Types.ObjectId(id));
      if (validIds.length === 0) return 0;
      filter._id = { $in: validIds };
    }

    const res = await NotificationModel.updateMany(filter, {
      $set: { isRead: true, readAt: new Date() },
    });
    return res.modifiedCount;
  }
}

export const notificationRepository = new NotificationRepository();
