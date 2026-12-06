import "server-only";
import { AppError } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { BADGE_THRESHOLDS, REACTION_SCORING } from "@/lib/scoring";
import type { PointLedgerReason } from "@/models/point-ledger.model";
import { moderationRepository } from "@/repositories/moderation.repository";
import { pointLedgerRepository } from "@/repositories/point-ledger.repository";
import { profileRepository } from "@/repositories/profile.repository";
import { roastRepository } from "@/repositories/roast.repository";
import { seasonRepository } from "@/repositories/season.repository";
import { voteRepository } from "@/repositories/vote.repository";
import type { CastVoteInput } from "@/validators/voting";

const REACTION_TO_LEDGER_REASON = {
  fire: "vote_received_fire",
  mid: "vote_received_mid",
  trash: "vote_received_trash",
} as const satisfies Record<string, PointLedgerReason>;

/** Cast a Fire, Mid, or Trash vote safely against self-votes and duplicate submissions. */
export async function castVote(voterId: string, input: CastVoteInput) {
  if (input.targetType !== "roast") {
    throw new AppError(
      "UNSUPPORTED_VOTE_TARGET",
      "Battle voting activates in Phase 6",
      400
    );
  }

  await consumeRateLimit({
    namespace: "votes:cast",
    identifier: voterId,
    limit: 60,
    windowSeconds: 3600,
  });

  const roast = await roastRepository.findActiveById(input.targetId);
  if (!roast) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }

  if (roast.visibility !== "public") {
    throw new AppError(
      "FORBIDDEN",
      "Only public roasts can receive community votes",
      403
    );
  }

  if (roast.authorId === voterId) {
    throw new AppError(
      "SELF_VOTE_NOT_ALLOWED",
      "You cannot vote on your own roast",
      400
    );
  }

  const blocked = await moderationRepository.isBlockedPair(
    voterId,
    roast.authorId
  );
  if (blocked) {
    throw new AppError(
      "BLOCKED_INTERACTION",
      "Cannot vote on content from a blocked user",
      403
    );
  }

  const scoring = REACTION_SCORING[input.reaction];
  const activeSeason = await seasonRepository.getOrEnsureActiveSeason();

  let vote;
  try {
    vote = await voteRepository.createVote({
      voterId,
      targetType: "roast",
      targetId: roast.id,
      reaction: input.reaction,
      weight: scoring.roastWeight,
      pointsGranted: scoring.points,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      throw new AppError(
        "DUPLICATE_VOTE",
        "You have already voted on this roast",
        409
      );
    }
    throw error;
  }

  const updatedRoast = await roastRepository.applyVoteReaction(
    roast.id,
    input.reaction,
    scoring.roastWeight
  );

  const ledgerResult = await pointLedgerRepository.recordEntry({
    userId: roast.authorId,
    seasonId: activeSeason.id,
    delta: scoring.points,
    reason: REACTION_TO_LEDGER_REASON[input.reaction],
    sourceType: "vote",
    sourceId: vote.id,
    idempotencyKey: `vote:${vote.id}`,
  });

  if (ledgerResult.inserted) {
    const badgesToAdd =
      (updatedRoast?.voteCounts.fire ?? 0) >=
      BADGE_THRESHOLDS.crowdPleaserFireVotes
        ? ["crowd_pleaser"]
        : [];

    await profileRepository.applyPointsDelta({
      userId: roast.authorId,
      allTimeDelta: scoring.points,
      seasonDelta: scoring.points,
      addBadges: badgesToAdd,
    });
  }

  return {
    voteId: vote.id,
    targetId: roast.id,
    reaction: vote.reaction,
    voteCounts: updatedRoast?.voteCounts ?? roast.voteCounts,
    score: updatedRoast?.score ?? roast.score,
  };
}
