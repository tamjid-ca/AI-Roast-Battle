import "server-only";
import { AppError } from "@/lib/api-response";
import { assertSafeText } from "@/lib/moderation";
import { consumeRateLimit } from "@/lib/rate-limit";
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
  return {
    ...created,
    author: authorMap.get(input.authorId) ?? null,
  };
}
