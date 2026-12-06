import "server-only";
import { AppError } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { followRepository } from "@/repositories/follow.repository";
import { moderationRepository } from "@/repositories/moderation.repository";
import {
  profileRepository,
  type AuthorSummaryDTO,
} from "@/repositories/profile.repository";
import { dispatchNotificationSafely } from "@/services/notification.service";
import type { SocialCursorQuery } from "@/validators/social";

export interface FollowListUserDTO extends AuthorSummaryDTO {
  followedAt: string;
  isViewerFollowing: boolean;
}

export async function followTargetUser(
  followerId: string,
  targetUserId: string
): Promise<{
  isFollowing: boolean;
  followerCount: number;
  followingCount: number;
}> {
  if (followerId === targetUserId) {
    throw new AppError(
      "CANNOT_FOLLOW_SELF",
      "You cannot follow your own account",
      400
    );
  }

  const [targetProfile, isActive] = await Promise.all([
    profileRepository.findByUserId(targetUserId),
    profileRepository.isUserActive(targetUserId),
  ]);

  if (!targetProfile || !isActive) {
    throw new AppError("USER_NOT_FOUND", "Target user not found", 404);
  }

  const blocked = await moderationRepository.isBlockedPair(
    followerId,
    targetUserId
  );
  if (blocked) {
    throw new AppError(
      "BLOCKED_INTERACTION",
      "Cannot follow a user involved in a block restriction",
      403
    );
  }

  await consumeRateLimit({
    namespace: "social:follow",
    identifier: followerId,
    limit: 60,
    windowSeconds: 3600,
  });

  const { created } = await followRepository.createFollow(
    followerId,
    targetUserId
  );

  if (created) {
    const actor = await profileRepository.findByUserId(followerId);
    await dispatchNotificationSafely({
      recipientId: targetUserId,
      actorId: followerId,
      type: "new_follower",
      entityType: "user",
      entityId: followerId,
      message: `@${actor?.username ?? "someone"} started following your roasts.`,
      linkUrl: actor ? `/u/${actor.username}` : "/notifications",
    });
  }

  const counts = await followRepository.getFollowCounts(targetUserId);
  return {
    isFollowing: true,
    ...counts,
  };
}

export async function unfollowTargetUser(
  followerId: string,
  targetUserId: string
): Promise<{
  isFollowing: boolean;
  followerCount: number;
  followingCount: number;
}> {
  await followRepository.deleteFollow(followerId, targetUserId);
  const counts = await followRepository.getFollowCounts(targetUserId);
  return {
    isFollowing: false,
    ...counts,
  };
}

export async function listFollowConnections(input: {
  targetUserId: string;
  direction: "followers" | "following";
  query: SocialCursorQuery;
  viewerUserId?: string | null;
}): Promise<{
  items: FollowListUserDTO[];
  nextCursor: string | null;
  hasMore: boolean;
}> {
  const target = await profileRepository.findByUserId(input.targetUserId);
  if (!target) {
    throw new AppError("USER_NOT_FOUND", "User not found", 404);
  }

  if (input.viewerUserId && input.viewerUserId !== input.targetUserId) {
    const blocked = await moderationRepository.isBlockedPair(
      input.viewerUserId,
      input.targetUserId
    );
    if (blocked) {
      throw new AppError("USER_NOT_FOUND", "User not found", 404);
    }
  }

  const excludeUserIds =
    await moderationRepository.getMutualBlockedUserIds(input.viewerUserId);

  const page = await followRepository.listConnections({
    userId: input.targetUserId,
    direction: input.direction,
    excludeUserIds,
    cursor: input.query.cursor,
    limit: input.query.limit,
  });

  const counterpartIds = page.items.map((item) => item.counterpartUserId);
  const [profileMap, followedSet] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(counterpartIds),
    followRepository.findFollowedTargetsSet(input.viewerUserId, counterpartIds),
  ]);

  const items: FollowListUserDTO[] = page.items
    .map((entry) => {
      const profile = profileMap.get(entry.counterpartUserId);
      if (!profile) return null;
      return {
        ...profile,
        followedAt: entry.edge.createdAt,
        isViewerFollowing: followedSet.has(entry.counterpartUserId),
      };
    })
    .filter((item): item is FollowListUserDTO => item !== null);

  return {
    items,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}
