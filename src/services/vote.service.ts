import "server-only";
import { AppError } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  BADGE_THRESHOLDS,
  BATTLE_VOTE_WEIGHTS,
  REACTION_SCORING,
  type ReactionScoreRule,
} from "@/lib/scoring";
import type { PointLedgerReason } from "@/models/point-ledger.model";
import type { VoteReaction } from "@/models/vote.model";
import { battleRepository } from "@/repositories/battle.repository";
import { battleParticipantRepository } from "@/repositories/battle-participant.repository";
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

async function insertVoteSafely(input: {
  voterId: string;
  targetType: "roast" | "battle";
  targetId: string;
  votedParticipantUserId?: string | null;
  reaction: VoteReaction;
  weight: number;
  pointsGranted: number;
  duplicateMessage: string;
}) {
  try {
    return await voteRepository.createVote({
      voterId: input.voterId,
      targetType: input.targetType,
      targetId: input.targetId,
      votedParticipantUserId: input.votedParticipantUserId ?? null,
      reaction: input.reaction,
      weight: input.weight,
      pointsGranted: input.pointsGranted,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      throw new AppError("DUPLICATE_VOTE", input.duplicateMessage, 409);
    }
    throw error;
  }
}

/** Cast a Fire, Mid, or Trash vote safely against self-votes and duplicate submissions. */
export async function castVote(voterId: string, input: CastVoteInput) {
  await consumeRateLimit({
    namespace: "votes:cast",
    identifier: voterId,
    limit: 60,
    windowSeconds: 3600,
  });

  if (input.targetType === "battle") {
    return castBattleVote(voterId, input);
  }

  const scoring: ReactionScoreRule = REACTION_SCORING[input.reaction];
  return castRoastVote(voterId, input, scoring);
}

async function castRoastVote(
  voterId: string,
  input: CastVoteInput,
  scoring: ReactionScoreRule
) {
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

  const activeSeason = await seasonRepository.getOrEnsureActiveSeason();

  const vote = await insertVoteSafely({
    voterId,
    targetType: "roast",
    targetId: roast.id,
    reaction: input.reaction,
    weight: scoring.roastWeight,
    pointsGranted: scoring.points,
    duplicateMessage: "You have already voted on this roast",
  });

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
    targetType: "roast" as const,
    targetId: roast.id,
    reaction: vote.reaction,
    voteCounts: updatedRoast?.voteCounts ?? roast.voteCounts,
    score: updatedRoast?.score ?? roast.score,
  };
}

async function castBattleVote(voterId: string, input: CastVoteInput) {
  const battleVoteWeight = BATTLE_VOTE_WEIGHTS[input.reaction];
  const votedParticipantUserId = input.votedParticipantUserId;
  if (!votedParticipantUserId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Select which battle participant you are voting for",
      400
    );
  }

  const battle = await battleRepository.findById(input.targetId);
  if (!battle) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  if (battle.status !== "voting_open") {
    throw new AppError(
      "BATTLE_VOTING_CLOSED",
      "Voting is not open for this battle",
      400
    );
  }

  if (
    !battle.votingEndsAt ||
    new Date(battle.votingEndsAt).getTime() <= Date.now()
  ) {
    throw new AppError(
      "BATTLE_VOTING_CLOSED",
      "Voting window for this battle has ended",
      400
    );
  }

  const participants = await battleParticipantRepository.findByBattleId(
    battle.id
  );
  if (participants.some((p) => p.userId === voterId)) {
    throw new AppError(
      "SELF_VOTE_NOT_ALLOWED",
      "Battle participants cannot vote in their own battle",
      400
    );
  }

  const targetParticipant = participants.find(
    (p) => p.userId === votedParticipantUserId
  );
  if (!targetParticipant) {
    throw new AppError(
      "INVALID_PARTICIPANT",
      "Selected user is not a participant in this battle",
      400
    );
  }

  for (const participant of participants) {
    const blocked = await moderationRepository.isBlockedPair(
      voterId,
      participant.userId
    );
    if (blocked) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "Cannot vote in a battle involving a blocked user",
        403
      );
    }
  }

  const vote = await insertVoteSafely({
    voterId,
    targetType: "battle",
    targetId: battle.id,
    votedParticipantUserId,
    reaction: input.reaction,
    weight: battleVoteWeight,
    pointsGranted: 0,
    duplicateMessage: "You have already voted in this battle",
  });

  const [updatedParticipant, totalVotes] = await Promise.all([
    battleParticipantRepository.applyVoteReaction({
      battleId: battle.id,
      participantUserId: votedParticipantUserId,
      reaction: input.reaction,
      battleVoteWeight,
    }),
    battleRepository.incrementTotalVotes(battle.id),
  ]);

  return {
    voteId: vote.id,
    targetType: "battle" as const,
    targetId: battle.id,
    votedParticipantUserId,
    reaction: vote.reaction,
    participantVoteCounts:
      updatedParticipant?.voteCounts ?? targetParticipant.voteCounts,
    participantBattleVoteScore:
      updatedParticipant?.battleVoteScore ?? targetParticipant.battleVoteScore,
    totalVotes,
  };
}
