import "server-only";
import { AppError } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { moderationRepository } from "@/repositories/moderation.repository";
import { profileRepository } from "@/repositories/profile.repository";
import { roastRepository } from "@/repositories/roast.repository";
import { savedRoastRepository } from "@/repositories/saved-roast.repository";
import { voteRepository } from "@/repositories/vote.repository";
import type { EnrichedRoastDTO } from "@/services/arena.service";
import type { SocialCursorQuery } from "@/validators/social";

export async function saveTargetRoast(
  userId: string,
  roastId: string
): Promise<{ saved: boolean; saveCount: number }> {
  const roast = await roastRepository.findActiveById(roastId);
  if (!roast) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }

  if (roast.visibility === "private" && roast.authorId !== userId) {
    throw new AppError("FORBIDDEN", "Cannot bookmark a private roast", 403);
  }

  if (roast.authorId !== userId) {
    const blocked = await moderationRepository.isBlockedPair(
      userId,
      roast.authorId
    );
    if (blocked) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "Cannot bookmark content from a blocked user",
        403
      );
    }
  }

  await consumeRateLimit({
    namespace: "roasts:save",
    identifier: userId,
    limit: 60,
    windowSeconds: 3600,
  });

  const { created } = await savedRoastRepository.saveRoast(userId, roast.id);
  const saveCount = created
    ? await roastRepository.adjustSaveCount(roast.id, 1)
    : roast.saveCount;

  return { saved: true, saveCount };
}

export async function unsaveTargetRoast(
  userId: string,
  roastId: string
): Promise<{ saved: boolean; saveCount: number }> {
  const { removed } = await savedRoastRepository.unsaveRoast(userId, roastId);
  const roast = await roastRepository.findActiveById(roastId);
  const saveCount = removed
    ? await roastRepository.adjustSaveCount(roastId, -1)
    : (roast?.saveCount ?? 0);

  return { saved: false, saveCount };
}

export async function listMySavedRoasts(
  userId: string,
  query: SocialCursorQuery
): Promise<{
  items: EnrichedRoastDTO[];
  nextCursor: string | null;
  hasMore: boolean;
}> {
  const [page, blockedIds] = await Promise.all([
    savedRoastRepository.listByUser({
      userId,
      cursor: query.cursor,
      limit: query.limit,
    }),
    moderationRepository.getMutualBlockedUserIds(userId),
  ]);

  const blockedSet = new Set(blockedIds);
  const roastMap = await roastRepository.findByIds(
    page.items.map((edge) => edge.roastId)
  );

  const visibleRoasts = page.items
    .map((edge) => roastMap.get(edge.roastId))
    .filter((roast): roast is NonNullable<typeof roast> => {
      if (!roast) return false;
      if (roast.visibility === "private" && roast.authorId !== userId) {
        return false;
      }
      if (blockedSet.has(roast.authorId)) return false;
      if (roast.subjectUserId && blockedSet.has(roast.subjectUserId)) {
        return false;
      }
      return true;
    });

  const userIds = visibleRoasts.flatMap((r) =>
    r.subjectUserId ? [r.authorId, r.subjectUserId] : [r.authorId]
  );

  const [authorMap, votesMap] = await Promise.all([
    profileRepository.findAuthorMapByUserIds(userIds),
    voteRepository.findViewerVotesMap(
      userId,
      "roast",
      visibleRoasts.map((r) => r.id)
    ),
  ]);

  const items: EnrichedRoastDTO[] = visibleRoasts.map((roast) => ({
    ...roast,
    author: authorMap.get(roast.authorId) ?? null,
    subject: roast.subjectUserId
      ? (authorMap.get(roast.subjectUserId) ?? null)
      : null,
    viewerReaction: votesMap[roast.id] ?? null,
    viewerSaved: true,
  }));

  return {
    items,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}
