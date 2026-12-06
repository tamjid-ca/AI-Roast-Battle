import "server-only";
import { AppError } from "@/lib/api-response";
import { assertSafeText } from "@/lib/moderation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { moderationRepository } from "@/repositories/moderation.repository";
import {
  profileRepository,
  type AuthorSummaryDTO,
} from "@/repositories/profile.repository";
import {
  roastRequestRepository,
  type RoastRequestDTO,
} from "@/repositories/roast-request.repository";
import { roastRepository, type RoastDTO } from "@/repositories/roast.repository";
import { voteRepository } from "@/repositories/vote.repository";
import type { VoteReaction } from "@/models/vote.model";
import type {
  CreateArenaRequestInput,
  SubmitArenaRoastInput,
} from "@/validators/arena";

export interface EnrichedRoastDTO extends RoastDTO {
  author: AuthorSummaryDTO | null;
  subject: AuthorSummaryDTO | null;
  viewerReaction: VoteReaction | null;
}

export interface EnrichedArenaRequestDTO extends RoastRequestDTO {
  author: AuthorSummaryDTO | null;
}

function enrichRoasts(
  roasts: RoastDTO[],
  authorMap: Map<string, AuthorSummaryDTO>,
  votesMap: Record<string, VoteReaction> = {}
): EnrichedRoastDTO[] {
  return roasts.map((roast) => ({
    ...roast,
    author: authorMap.get(roast.authorId) ?? null,
    subject: roast.subjectUserId
      ? (authorMap.get(roast.subjectUserId) ?? null)
      : null,
    viewerReaction: votesMap[roast.id] ?? null,
  }));
}

export async function getArenaFeed(input: {
  sort: "recent" | "top";
  cursor?: string;
  limit: number;
  viewerUserId?: string | null;
}) {
  const excludeUserIds = await moderationRepository.getMutualBlockedUserIds(
    input.viewerUserId
  );

  const page = await roastRepository.listPublicFeed({
    sort: input.sort,
    cursor: input.cursor,
    limit: input.limit,
    excludeUserIds,
  });

  const userIds = page.items.flatMap((r) =>
    r.subjectUserId ? [r.authorId, r.subjectUserId] : [r.authorId]
  );
  const [authorMap, votesMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(userIds),
    voteRepository.findViewerVotesMap(
      input.viewerUserId,
      "roast",
      page.items.map((r) => r.id)
    ),
  ]);

  return {
    items: enrichRoasts(page.items, authorMap, votesMap),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function getArenaRequestsFeed(input: {
  cursor?: string;
  limit: number;
  viewerUserId?: string | null;
}) {
  const excludeUserIds = await moderationRepository.getMutualBlockedUserIds(
    input.viewerUserId
  );

  const page = await roastRequestRepository.listOpenRequests({
    cursor: input.cursor,
    limit: input.limit,
    excludeUserIds,
  });

  const authorMap = await profileRepository.findAuthorMapByUserIds(
    page.items.map((item) => item.userId)
  );

  const items: EnrichedArenaRequestDTO[] = page.items.map((item) => ({
    ...item,
    author: authorMap.get(item.userId) ?? null,
  }));

  return {
    items,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function createArenaRequest(
  userId: string,
  input: CreateArenaRequestInput
): Promise<EnrichedArenaRequestDTO> {
  const safePrompt = assertSafeText(input.promptText, "user_input");

  await consumeRateLimit({
    namespace: "arena:create-request",
    identifier: userId,
    limit: 6,
    windowSeconds: 3600,
  });

  const created = await roastRequestRepository.createRequest({
    userId,
    promptText: safePrompt,
    preferredStyle: input.preferredStyle,
  });

  const authorMap = await profileRepository.findAuthorMapByUserIds([userId]);
  return {
    ...created,
    author: authorMap.get(userId) ?? null,
  };
}

export async function getArenaRequestDetail(
  requestId: string,
  viewerUserId?: string | null
) {
  const req = await roastRequestRepository.findActiveById(requestId);
  if (!req) {
    throw new AppError("ARENA_REQUEST_NOT_FOUND", "Hot-seat request not found", 404);
  }

  if (viewerUserId && viewerUserId !== req.userId) {
    const blocked = await moderationRepository.isBlockedPair(
      viewerUserId,
      req.userId
    );
    if (blocked) {
      throw new AppError("ARENA_REQUEST_NOT_FOUND", "Hot-seat request not found", 404);
    }
  }

  const excludeUserIds = await moderationRepository.getMutualBlockedUserIds(
    viewerUserId
  );
  const roasts = await roastRepository.listByArenaRequest(
    requestId,
    excludeUserIds,
    25
  );

  const authorIds = [
    req.userId,
    ...roasts.flatMap((r) =>
      r.subjectUserId ? [r.authorId, r.subjectUserId] : [r.authorId]
    ),
  ];
  const [authorMap, votesMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(authorIds),
    voteRepository.findViewerVotesMap(
      viewerUserId,
      "roast",
      roasts.map((r) => r.id)
    ),
  ]);

  return {
    request: {
      ...req,
      author: authorMap.get(req.userId) ?? null,
    },
    roasts: enrichRoasts(roasts, authorMap, votesMap),
  };
}

export async function submitArenaRoast(
  authorId: string,
  requestId: string,
  input: SubmitArenaRoastInput
): Promise<EnrichedRoastDTO> {
  const req = await roastRequestRepository.findActiveById(requestId);
  if (!req) {
    throw new AppError(
      "ARENA_REQUEST_NOT_FOUND",
      "Hot-seat request not found",
      404
    );
  }

  if (req.status !== "open") {
    throw new AppError(
      "ARENA_REQUEST_CLOSED",
      "This hot-seat request is no longer accepting new roasts",
      400
    );
  }

  if (req.userId === authorId) {
    throw new AppError(
      "SELF_ROAST_NOT_ALLOWED",
      "You cannot submit a normal arena roast against your own hot-seat request",
      400
    );
  }

  const blocked = await moderationRepository.isBlockedPair(authorId, req.userId);
  if (blocked) {
    throw new AppError(
      "BLOCKED_INTERACTION",
      "Cannot interact with a blocked user's hot-seat request",
      403
    );
  }

  const safeContent = assertSafeText(input.content, "user_input");

  await consumeRateLimit({
    namespace: "arena:submit-roast",
    identifier: authorId,
    limit: 20,
    windowSeconds: 3600,
  });

  const created = await roastRepository.createArenaRoast({
    authorId,
    subjectUserId: req.userId,
    arenaRequestId: req.id,
    content: safeContent,
    style: input.style,
  });

  await Promise.all([
    roastRequestRepository.incrementRoastCount(req.id),
    profileRepository.recordCreatedRoast(authorId, "public"),
    profileRepository.incrementRoastsReceived(req.userId),
  ]);

  const authorMap = await profileRepository.findAuthorMapByUserIds([
    authorId,
    req.userId,
  ]);

  return {
    ...created,
    author: authorMap.get(authorId) ?? null,
    subject: authorMap.get(req.userId) ?? null,
    viewerReaction: null,
  };
}

export async function getEnrichedRoastDetail(
  roastId: string,
  viewerUserId?: string | null
): Promise<EnrichedRoastDTO> {
  const roast = await roastRepository.findActiveById(roastId);
  if (!roast) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }

  const isOwner = Boolean(viewerUserId && viewerUserId === roast.authorId);
  if (roast.visibility === "private" && !isOwner) {
    throw new AppError("FORBIDDEN", "This roast is private", 403);
  }

  if (!isOwner && viewerUserId) {
    const blockedAuthor = await moderationRepository.isBlockedPair(
      viewerUserId,
      roast.authorId
    );
    const blockedSubject = roast.subjectUserId
      ? await moderationRepository.isBlockedPair(
          viewerUserId,
          roast.subjectUserId
        )
      : false;

    if (blockedAuthor || blockedSubject) {
      throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
    }
  }

  const userIds = roast.subjectUserId
    ? [roast.authorId, roast.subjectUserId]
    : [roast.authorId];
  const [authorMap, votesMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(userIds),
    voteRepository.findViewerVotesMap(viewerUserId, "roast", [roast.id]),
  ]);

  return {
    ...roast,
    author: authorMap.get(roast.authorId) ?? null,
    subject: roast.subjectUserId
      ? (authorMap.get(roast.subjectUserId) ?? null)
      : null,
    viewerReaction: votesMap[roast.id] ?? null,
  };
}
