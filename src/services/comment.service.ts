import "server-only";
import { AppError } from "@/lib/api-response";
import { assertSafeText } from "@/lib/moderation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { battleRepository } from "@/repositories/battle.repository";
import { battleParticipantRepository } from "@/repositories/battle-participant.repository";
import {
  commentRepository,
  type CommentDTO,
} from "@/repositories/comment.repository";
import { moderationRepository } from "@/repositories/moderation.repository";
import {
  profileRepository,
  type AuthorSummaryDTO,
} from "@/repositories/profile.repository";
import { roastRepository } from "@/repositories/roast.repository";
import { dispatchNotificationSafely } from "@/services/notification.service";
import type { CreateCommentInput } from "@/validators/arena";

export interface EnrichedCommentDTO extends CommentDTO {
  author: AuthorSummaryDTO | null;
}

export async function listCommentsForRoast(input: {
  roastId: string;
  cursor?: string;
  limit: number;
  viewerUserId?: string | null;
}) {
  const roast = await roastRepository.findActiveById(input.roastId);
  if (!roast) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }

  const isOwner = Boolean(
    input.viewerUserId && input.viewerUserId === roast.authorId
  );
  if (roast.visibility === "private" && !isOwner) {
    throw new AppError("FORBIDDEN", "This roast is private", 403);
  }

  const excludeAuthorIds = await moderationRepository.getMutualBlockedUserIds(
    input.viewerUserId
  );

  const page = await commentRepository.listByTarget({
    targetType: "roast",
    targetId: input.roastId,
    cursor: input.cursor,
    limit: input.limit,
    excludeAuthorIds,
  });

  const authorMap = await profileRepository.findAuthorMapByUserIds(
    page.items.map((c) => c.authorId)
  );

  const items: EnrichedCommentDTO[] = page.items.map((c) => ({
    ...c,
    author: authorMap.get(c.authorId) ?? null,
  }));

  return {
    items,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function addCommentToRoast(input: {
  roastId: string;
  authorId: string;
  data: CreateCommentInput;
}): Promise<EnrichedCommentDTO> {
  const roast = await roastRepository.findActiveById(input.roastId);
  if (!roast) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }

  if (roast.visibility === "private" && roast.authorId !== input.authorId) {
    throw new AppError("FORBIDDEN", "Cannot comment on a private roast", 403);
  }

  if (roast.authorId !== input.authorId) {
    const blocked = await moderationRepository.isBlockedPair(
      input.authorId,
      roast.authorId
    );
    if (blocked) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "Cannot comment on content from a blocked user",
        403
      );
    }
  }

  const safeContent = assertSafeText(input.data.content, "user_input");

  await consumeRateLimit({
    namespace: "comments:create",
    identifier: input.authorId,
    limit: 30,
    windowSeconds: 3600,
  });

  const created = await commentRepository.createComment({
    targetType: "roast",
    targetId: input.roastId,
    authorId: input.authorId,
    content: safeContent,
  });

  await roastRepository.incrementCommentCount(input.roastId, 1);

  const authorMap = await profileRepository.findAuthorMapByUserIds([
    input.authorId,
  ]);
  const actor = authorMap.get(input.authorId) ?? null;

  await dispatchNotificationSafely({
    recipientId: roast.authorId,
    actorId: input.authorId,
    type: "roast_comment",
    entityType: "roast",
    entityId: roast.id,
    message: `@${actor?.username ?? "someone"} commented on your roast.`,
    linkUrl: `/roasts/${roast.id}`,
  });

  return {
    ...created,
    author: actor,
  };
}

export async function listCommentsForBattle(input: {
  battleId: string;
  cursor?: string;
  limit: number;
  viewerUserId?: string | null;
}) {
  const battle = await battleRepository.findById(input.battleId);
  if (!battle) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  const excludeAuthorIds = await moderationRepository.getMutualBlockedUserIds(
    input.viewerUserId
  );

  const page = await commentRepository.listByTarget({
    targetType: "battle",
    targetId: input.battleId,
    cursor: input.cursor,
    limit: input.limit,
    excludeAuthorIds,
  });

  const authorMap = await profileRepository.findAuthorMapByUserIds(
    page.items.map((c) => c.authorId)
  );

  return {
    items: page.items.map((c) => ({
      ...c,
      author: authorMap.get(c.authorId) ?? null,
    })),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function addCommentToBattle(input: {
  battleId: string;
  authorId: string;
  data: CreateCommentInput;
}): Promise<EnrichedCommentDTO> {
  const battle = await battleRepository.findById(input.battleId);
  if (!battle) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  const participants = await battleParticipantRepository.findByBattleId(
    battle.id
  );

  for (const participant of participants) {
    if (participant.userId === input.authorId) continue;
    const blocked = await moderationRepository.isBlockedPair(
      input.authorId,
      participant.userId
    );
    if (blocked) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "Cannot comment on a battle involving a blocked user",
        403
      );
    }
  }

  const safeContent = assertSafeText(input.data.content, "user_input");

  await consumeRateLimit({
    namespace: "comments:create",
    identifier: input.authorId,
    limit: 30,
    windowSeconds: 3600,
  });

  const created = await commentRepository.createComment({
    targetType: "battle",
    targetId: battle.id,
    authorId: input.authorId,
    content: safeContent,
  });

  await battleRepository.incrementCommentCount(battle.id, 1);

  const authorMap = await profileRepository.findAuthorMapByUserIds([
    input.authorId,
  ]);
  const actor = authorMap.get(input.authorId) ?? null;

  await Promise.all(
    participants
      .filter((p) => p.inviteStatus === "accepted" && p.userId !== input.authorId)
      .map((participant) =>
        dispatchNotificationSafely({
          recipientId: participant.userId,
          actorId: input.authorId,
          type: "battle_comment",
          entityType: "battle",
          entityId: battle.id,
          message: `@${actor?.username ?? "someone"} commented on your 1v1 battle.`,
          linkUrl: `/battles/${battle.id}`,
        })
      )
  );

  return {
    ...created,
    author: actor,
  };
}
