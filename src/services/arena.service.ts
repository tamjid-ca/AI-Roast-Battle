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
import { savedRoastRepository } from "@/repositories/saved-roast.repository";
import { voteRepository } from "@/repositories/vote.repository";
import type { VoteReaction } from "@/models/vote.model";
import { dispatchNotificationSafely } from "@/services/notification.service";
import type {
  CreateArenaRequestInput,
  SubmitArenaRoastInput,
} from "@/validators/arena";
import type { ArenaRevengeInput } from "@/validators/social";

export interface EnrichedRoastDTO extends RoastDTO {
  author: AuthorSummaryDTO | null;
  subject: AuthorSummaryDTO | null;
  viewerReaction: VoteReaction | null;
  viewerSaved: boolean;
}

export interface EnrichedArenaRequestDTO extends RoastRequestDTO {
  author: AuthorSummaryDTO | null;
}

function enrichRoasts(
  roasts: RoastDTO[],
  authorMap: Map<string, AuthorSummaryDTO>,
  votesMap: Record<string, VoteReaction> = {},
  savedMap: Record<string, boolean> = {}
): EnrichedRoastDTO[] {
  return roasts.map((roast) => ({
    ...roast,
    author: authorMap.get(roast.authorId) ?? null,
    subject: roast.subjectUserId
      ? (authorMap.get(roast.subjectUserId) ?? null)
      : null,
    viewerReaction: votesMap[roast.id] ?? null,
    viewerSaved: Boolean(savedMap[roast.id]),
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
  const roastIds = page.items.map((r) => r.id);
  const [authorMap, votesMap, savedMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(userIds),
    voteRepository.findViewerVotesMap(input.viewerUserId, "roast", roastIds),
    savedRoastRepository.findSavedRoastIdsMap(input.viewerUserId, roastIds),
  ]);

  return {
    items: enrichRoasts(page.items, authorMap, votesMap, savedMap),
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

  const revengeRoastRaw =
    req.revengeRoastId && !excludeUserIds.includes(req.userId)
      ? await roastRepository.findActiveById(req.revengeRoastId)
      : null;

  const allRoasts = revengeRoastRaw ? [...roasts, revengeRoastRaw] : roasts;
  const authorIds = [
    req.userId,
    ...allRoasts.flatMap((r) =>
      r.subjectUserId ? [r.authorId, r.subjectUserId] : [r.authorId]
    ),
  ];
  const allIds = allRoasts.map((r) => r.id);
  const [authorMap, votesMap, savedMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(authorIds),
    voteRepository.findViewerVotesMap(viewerUserId, "roast", allIds),
    savedRoastRepository.findSavedRoastIdsMap(viewerUserId, allIds),
  ]);

  const enrichedList = enrichRoasts(roasts, authorMap, votesMap, savedMap);
  const revengeRoast = revengeRoastRaw
    ? enrichRoasts([revengeRoastRaw], authorMap, votesMap, savedMap)[0] ?? null
    : null;

  return {
    request: {
      ...req,
      author: authorMap.get(req.userId) ?? null,
    },
    roasts: enrichedList,
    revengeRoast,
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
  const roasterProfile = authorMap.get(authorId) ?? null;

  await dispatchNotificationSafely({
    recipientId: req.userId,
    actorId: authorId,
    type: "arena_roast_received",
    entityType: "arena_request",
    entityId: req.id,
    message: `@${roasterProfile?.username ?? "someone"} roasted your hot-seat prompt.`,
    linkUrl: `/arena/requests/${req.id}`,
  });

  return {
    ...created,
    author: roasterProfile,
    subject: authorMap.get(req.userId) ?? null,
    viewerReaction: null,
    viewerSaved: false,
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
  const [authorMap, votesMap, savedMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(userIds),
    voteRepository.findViewerVotesMap(viewerUserId, "roast", [roast.id]),
    savedRoastRepository.findSavedRoastIdsMap(viewerUserId, [roast.id]),
  ]);

  return {
    ...roast,
    author: authorMap.get(roast.authorId) ?? null,
    subject: roast.subjectUserId
      ? (authorMap.get(roast.subjectUserId) ?? null)
      : null,
    viewerReaction: votesMap[roast.id] ?? null,
    viewerSaved: Boolean(savedMap[roast.id]),
  };
}

/** Allow Hot Seat OP to accept defeat or fire back with a Revenge Roast. */
export async function respondToArenaRequestOutcome(
  userId: string,
  requestId: string,
  input: ArenaRevengeInput
): Promise<{
  request: EnrichedArenaRequestDTO;
  revengeRoast: EnrichedRoastDTO | null;
}> {
  const req = await roastRequestRepository.findActiveById(requestId);
  if (!req) {
    throw new AppError(
      "ARENA_REQUEST_NOT_FOUND",
      "Hot-seat request not found",
      404
    );
  }

  if (req.userId !== userId) {
    throw new AppError(
      "FORBIDDEN",
      "Only the hot-seat author can accept the loss or drop a revenge roast",
      403
    );
  }

  const authorMap = await profileRepository.findAuthorMapByUserIds([req.userId]);
  const opAuthor = authorMap.get(req.userId) ?? null;

  if (input.action === "accept_loss") {
    const updated = await roastRequestRepository.markLossAccepted(
      req.id,
      userId
    );
    if (!updated) {
      throw new AppError(
        "INVALID_REQUEST_STATE",
        "This hot-seat thread already recorded an outcome",
        409
      );
    }

    return {
      request: { ...updated, author: opAuthor },
      revengeRoast: null,
    };
  }

  if (req.status !== "open" && req.status !== "loss_accepted") {
    throw new AppError(
      "INVALID_REQUEST_STATE",
      "Revenge roast has already been published for this thread",
      409
    );
  }

  const safeContent = assertSafeText(input.content ?? "", "user_input");

  await consumeRateLimit({
    namespace: "arena:revenge",
    identifier: userId,
    limit: 10,
    windowSeconds: 3600,
  });

  const existingRoasts = await roastRepository.listByArenaRequest(req.id, [], 15);
  const chosenTarget = input.targetRoastId
    ? (existingRoasts.find((r) => r.id === input.targetRoastId) ??
      existingRoasts[0])
    : existingRoasts[0];

  const subjectUserId =
    chosenTarget && chosenTarget.authorId !== userId
      ? chosenTarget.authorId
      : null;

  const created = await roastRepository.createRevengeRoast({
    authorId: userId,
    subjectUserId,
    arenaRequestId: req.id,
    parentRoastId: chosenTarget?.id ?? null,
    content: safeContent,
    style: req.preferredStyle,
  });

  const updated = await roastRequestRepository.markRevengePosted(
    req.id,
    userId,
    created.id
  );
  if (!updated) {
    throw new AppError(
      "INVALID_REQUEST_STATE",
      "Could not update hot-seat status for revenge roast",
      409
    );
  }

  await profileRepository.recordCreatedRoast(userId, "public");

  let subjectAuthor: AuthorSummaryDTO | null = null;
  if (subjectUserId) {
    const subjectMap = await profileRepository.findAuthorMapByUserIds([
      subjectUserId,
    ]);
    subjectAuthor = subjectMap.get(subjectUserId) ?? null;
    await profileRepository.incrementRoastsReceived(subjectUserId);
    await dispatchNotificationSafely({
      recipientId: subjectUserId,
      actorId: userId,
      type: "revenge_posted",
      entityType: "arena_request",
      entityId: req.id,
      message: `@${opAuthor?.username ?? "the OP"} fired back with a Revenge Roast!`,
      linkUrl: `/arena/requests/${req.id}`,
    });
  }

  return {
    request: { ...updated, author: opAuthor },
    revengeRoast: {
      ...created,
      author: opAuthor,
      subject: subjectAuthor,
      viewerReaction: null,
      viewerSaved: false,
    },
  };
}

/** Return today's featured Daily Roast of the Day (selected atomically once per UTC day). */
export async function getDailyRoastOfTheDay(
  viewerUserId?: string | null
): Promise<EnrichedRoastDTO | null> {
  const utcDateKey = new Date().toISOString().slice(0, 10);
  const roast = await roastRepository.findOrPickRoastOfTheDay(utcDateKey);
  if (!roast) return null;

  if (viewerUserId) {
    const blocked = await moderationRepository.isBlockedPair(
      viewerUserId,
      roast.authorId
    );
    if (blocked) return null;
  }

  const userIds = roast.subjectUserId
    ? [roast.authorId, roast.subjectUserId]
    : [roast.authorId];
  const [authorMap, votesMap, savedMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(userIds),
    voteRepository.findViewerVotesMap(viewerUserId, "roast", [roast.id]),
    savedRoastRepository.findSavedRoastIdsMap(viewerUserId, [roast.id]),
  ]);

  return {
    ...roast,
    author: authorMap.get(roast.authorId) ?? null,
    subject: roast.subjectUserId
      ? (authorMap.get(roast.subjectUserId) ?? null)
      : null,
    viewerReaction: votesMap[roast.id] ?? null,
    viewerSaved: Boolean(savedMap[roast.id]),
  };
}
