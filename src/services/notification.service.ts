import "server-only";
import { moderationRepository } from "@/repositories/moderation.repository";
import {
  notificationRepository,
  type NotificationDTO,
} from "@/repositories/notification.repository";
import {
  profileRepository,
  type AuthorSummaryDTO,
} from "@/repositories/profile.repository";
import type {
  NotificationEntityType,
  NotificationType,
} from "@/models/notification.model";
import type {
  MarkNotificationsReadInput,
  NotificationsQuery,
} from "@/validators/social";

export interface EnrichedNotificationDTO extends NotificationDTO {
  actor: AuthorSummaryDTO | null;
}

/** Fire-and-forget notification helper enforcing actor/recipient separation and block rules. */
export async function dispatchNotificationSafely(input: {
  recipientId: string;
  actorId?: string | null;
  type: NotificationType;
  entityType: NotificationEntityType;
  entityId: string;
  message: string;
  linkUrl: string;
}): Promise<void> {
  if (!input.recipientId) return;
  if (input.actorId && input.actorId === input.recipientId) return;

  try {
    if (input.actorId) {
      const blocked = await moderationRepository.isBlockedPair(
        input.recipientId,
        input.actorId
      );
      if (blocked) return;
    }

    await notificationRepository.create(input);
  } catch (error) {
    console.error("Failed to dispatch notification:", error);
  }
}

export async function getUnreadNotificationCount(
  userId: string
): Promise<number> {
  return notificationRepository.countUnread(userId);
}

export async function listMyNotifications(
  userId: string,
  query: NotificationsQuery
): Promise<{
  items: EnrichedNotificationDTO[];
  unreadCount: number;
  nextCursor: string | null;
  hasMore: boolean;
}> {
  const [page, unreadCount] = await Promise.all([
    notificationRepository.listByRecipient({
      recipientId: userId,
      filter: query.filter,
      cursor: query.cursor,
      limit: query.limit,
    }),
    notificationRepository.countUnread(userId),
  ]);

  const actorIds = page.items
    .map((n) => n.actorId)
    .filter((id): id is string => Boolean(id));
  const actorMap = await profileRepository.findAuthorMapByUserIds(actorIds);

  return {
    items: page.items.map((item) => ({
      ...item,
      actor: item.actorId ? (actorMap.get(item.actorId) ?? null) : null,
    })),
    unreadCount,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function markMyNotificationsRead(
  userId: string,
  input: MarkNotificationsReadInput
): Promise<{ modifiedCount: number; unreadCount: number }> {
  const modifiedCount = await notificationRepository.markRead({
    recipientId: userId,
    markAll: input.markAll,
    notificationIds: input.notificationIds,
  });
  const unreadCount = await notificationRepository.countUnread(userId);
  return { modifiedCount, unreadCount };
}
