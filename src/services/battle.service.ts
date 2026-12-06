import "server-only";
import crypto from "node:crypto";
import {
  generateBattleRoastsFromOpenRouter,
  generateGroupBattleRoastsFromOpenRouter,
} from "@/lib/ai/openrouter";
import { AppError } from "@/lib/api-response";
import { assertSafeText } from "@/lib/moderation";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  BATTLE_DEFAULTS,
  BATTLE_SCORING,
  computeBattleWinAward,
  resolveBattleBadges,
} from "@/lib/scoring";
import {
  battleRepository,
  type BattleDTO,
} from "@/repositories/battle.repository";
import {
  battleParticipantRepository,
  type BattleParticipantDTO,
} from "@/repositories/battle-participant.repository";
import { moderationRepository } from "@/repositories/moderation.repository";
import { pointLedgerRepository } from "@/repositories/point-ledger.repository";
import {
  profileRepository,
  type AuthorSummaryDTO,
} from "@/repositories/profile.repository";
import { seasonRepository } from "@/repositories/season.repository";
import {
  voteRepository,
  type ViewerBattleVote,
} from "@/repositories/vote.repository";
import { dispatchNotificationSafely } from "@/services/notification.service";
import type {
  BattleListQuery,
  CreateBattleInput,
  RespondBattleInput,
  SubmitBattleBioInput,
} from "@/validators/battle";

export interface EnrichedBattleParticipantDTO extends BattleParticipantDTO {
  profile: AuthorSummaryDTO | null;
}

export interface EnrichedBattleDTO extends Omit<BattleDTO, "inviteCode"> {
  inviteCode: string | null;
  participants: EnrichedBattleParticipantDTO[];
  viewerVote: ViewerBattleVote | null;
  isViewerParticipant: boolean;
}

async function enrichBattles(
  battles: BattleDTO[],
  viewerUserId?: string | null,
  options?: { exposeInviteCode?: boolean }
): Promise<EnrichedBattleDTO[]> {
  if (battles.length === 0) return [];

  const battleIds = battles.map((b) => b.id);
  const [participantsMap, viewerVotesMap] = await Promise.all([
    battleParticipantRepository.findByBattleIds(battleIds),
    voteRepository.findViewerBattleVotesMap(viewerUserId, battleIds),
  ]);

  const userIds = new Set<string>();
  for (const battle of battles) {
    userIds.add(battle.challengerId);
    if (battle.opponentId) userIds.add(battle.opponentId);
    for (const p of participantsMap.get(battle.id) ?? []) {
      userIds.add(p.userId);
    }
  }

  const profileMap = await profileRepository.findAuthorMapByUserIds(
    Array.from(userIds)
  );

  return battles.map((battle) => {
    const rawParticipants = participantsMap.get(battle.id) ?? [];
    const participants: EnrichedBattleParticipantDTO[] = rawParticipants.map(
      (p) => ({
        ...p,
        profile: profileMap.get(p.userId) ?? null,
      })
    );

    const isViewerParticipant = Boolean(
      viewerUserId &&
        (battle.challengerId === viewerUserId ||
          battle.opponentId === viewerUserId ||
          rawParticipants.some((p) => p.userId === viewerUserId))
    );

    const canSeeInviteCode = Boolean(
      battle.inviteCode && (isViewerParticipant || options?.exposeInviteCode)
    );

    return {
      ...battle,
      inviteCode: canSeeInviteCode ? battle.inviteCode : null,
      participants,
      viewerVote: viewerVotesMap[battle.id] ?? null,
      isViewerParticipant,
    };
  });
}

async function enrichSingleBattle(
  battle: BattleDTO,
  viewerUserId?: string | null,
  options?: { exposeInviteCode?: boolean }
): Promise<EnrichedBattleDTO> {
  const [enriched] = await enrichBattles([battle], viewerUserId, options);
  if (!enriched) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }
  return enriched;
}

function resolveParticipantRoastMaterial(input: {
  submittedBio: string | null;
  useProfileInfo: boolean;
  profileBio: string;
  displayName: string;
  username: string;
}): string {
  const parts: string[] = [];
  if (input.useProfileInfo && input.profileBio.trim().length > 0) {
    parts.push(`Profile bio: ${input.profileBio.trim()}`);
  }
  if (input.submittedBio && input.submittedBio.trim().length > 0) {
    parts.push(`Submitted prompt: ${input.submittedBio.trim()}`);
  }
  if (parts.length === 0) {
    return assertSafeText(
      `${input.displayName} (@${input.username}) entered the ring without a bio — roast their bold overconfidence.`,
      "user_input"
    );
  }
  return assertSafeText(parts.join(" | ").slice(0, 360), "user_input");
}

const ROULETTE_SURPRISE_PROMPTS = [
  "Roast Roulette: Chaotic Weekend Decisions",
  "Roast Roulette: Unsolicited Main-Character Energy",
  "Roast Roulette: Questionable Career & Side-Hustle Delusions",
  "Roast Roulette: Group-Chat Menace Trial",
  "Roast Roulette: Zero-Sleep Caffeine Survival Mode",
] as const;

const GROUP_MIN_PARTICIPANTS = 4;

/** Create a 1v1 friend/random, Roast Roulette, or 4-8 player Group Roast battle. */
export async function createBattle(
  challengerId: string,
  input: CreateBattleInput
): Promise<EnrichedBattleDTO> {
  await consumeRateLimit({
    namespace: "battles:create",
    identifier: challengerId,
    limit: 15,
    windowSeconds: 3600,
  });

  const resolvedTopic =
    input.topicOrPrompt ??
    (input.mode === "roulette"
      ? ROULETTE_SURPRISE_PROMPTS[
          Math.floor(Math.random() * ROULETTE_SURPRISE_PROMPTS.length)
        ]!
      : input.mode === "group"
        ? "Open Group Roast Circle"
        : "Open 1v1 Roast Battle");

  const safeTopic = assertSafeText(resolvedTopic, "user_input");
  const now = new Date();
  const acceptanceExpiresAt = new Date(
    now.getTime() + BATTLE_DEFAULTS.acceptanceExpiryHours * 3600_000
  );
  const season = await seasonRepository.getOrEnsureActiveSeason();

  if (input.mode === "group") {
    const maxParticipants = Math.min(
      8,
      Math.max(GROUP_MIN_PARTICIPANTS, input.maxParticipants ?? 4)
    );
    const inviteCode = crypto.randomBytes(4).toString("hex").toUpperCase();
    const battle = await battleRepository.create({
      mode: "group",
      challengerId,
      opponentId: null,
      inviteCode,
      topicOrPrompt: safeTopic,
      style: input.style,
      intensity: input.intensity,
      maxParticipants,
      votingDurationHours: input.votingDurationHours,
      acceptanceExpiresAt,
      seasonId: season.id,
    });

    await battleParticipantRepository.createParticipants([
      {
        battleId: battle.id,
        userId: challengerId,
        role: "participant",
        inviteStatus: "accepted",
      },
    ]);

    return enrichSingleBattle(battle, challengerId, { exposeInviteCode: true });
  }

  if (input.mode === "1v1_friend") {
    if (input.opponentUsername) {
      const opponent = await profileRepository.findByUsername(
        input.opponentUsername
      );
      if (!opponent) {
        throw new AppError(
          "OPPONENT_NOT_FOUND",
          `No fighter found with username @${input.opponentUsername}`,
          404
        );
      }

      if (opponent.userId === challengerId) {
        throw new AppError(
          "CANNOT_CHALLENGE_SELF",
          "You cannot start a 1v1 battle against yourself",
          400
        );
      }

      const active = await profileRepository.isUserActive(opponent.userId);
      if (!active) {
        throw new AppError(
          "OPPONENT_UNAVAILABLE",
          "Selected user account is not active",
          400
        );
      }

      const blocked = await moderationRepository.isBlockedPair(
        challengerId,
        opponent.userId
      );
      if (blocked) {
        throw new AppError(
          "BLOCKED_INTERACTION",
          "Cannot challenge this user due to a block restriction",
          403
        );
      }

      if (!opponent.privacy.allowFriendChallenges) {
        throw new AppError(
          "CHALLENGE_DISABLED",
          `@${opponent.username} has disabled direct friend challenges`,
          403
        );
      }

      const battle = await battleRepository.create({
        mode: "1v1_friend",
        challengerId,
        opponentId: opponent.userId,
        topicOrPrompt: safeTopic,
        style: input.style,
        intensity: input.intensity,
        votingDurationHours: input.votingDurationHours,
        acceptanceExpiresAt,
        seasonId: season.id,
      });

      await battleParticipantRepository.createParticipants([
        {
          battleId: battle.id,
          userId: challengerId,
          role: "challenger",
          inviteStatus: "accepted",
        },
        {
          battleId: battle.id,
          userId: opponent.userId,
          role: "opponent",
          inviteStatus: "pending",
        },
      ]);

      await dispatchNotificationSafely({
        recipientId: opponent.userId,
        actorId: challengerId,
        type: "battle_invite",
        entityType: "battle",
        entityId: battle.id,
        message: "You were challenged to a 1v1 Roast Battle!",
        linkUrl: `/battles/${battle.id}`,
      });

      return enrichSingleBattle(battle, challengerId);
    }

    const inviteCode = crypto.randomBytes(4).toString("hex").toUpperCase();
    const battle = await battleRepository.create({
      mode: "1v1_friend",
      challengerId,
      opponentId: null,
      inviteCode,
      topicOrPrompt: safeTopic,
      style: input.style,
      intensity: input.intensity,
      votingDurationHours: input.votingDurationHours,
      acceptanceExpiresAt,
      seasonId: season.id,
    });

    await battleParticipantRepository.createParticipants([
      {
        battleId: battle.id,
        userId: challengerId,
        role: "challenger",
        inviteStatus: "accepted",
      },
    ]);

    return enrichSingleBattle(battle, challengerId, { exposeInviteCode: true });
  }

  // Random / Roulette matchmaking path: claim open queue lobby, else invite eligible random opponent or open queue.
  const matchMode = input.mode === "roulette" ? "roulette" : "1v1_random";
  const blockedIds = await moderationRepository.getMutualBlockedUserIds(
    challengerId
  );

  const claimedOpen = await battleRepository.findAndClaimOpenRandomBattle({
    mode: matchMode,
    viewerUserId: challengerId,
    excludeChallengerIds: blockedIds,
    now,
  });

  if (claimedOpen) {
    await battleParticipantRepository.ensureAcceptedParticipant({
      battleId: claimedOpen.id,
      userId: challengerId,
      role: "opponent",
    });
    return enrichSingleBattle(claimedOpen, challengerId);
  }

  const eligibleOpponent = await profileRepository.findRandomEligibleOpponent({
    excludeUserIds: [challengerId, ...blockedIds],
  });

  const battle = await battleRepository.create({
    mode: matchMode,
    challengerId,
    opponentId: eligibleOpponent ? eligibleOpponent.userId : null,
    topicOrPrompt: safeTopic,
    style: input.style,
    intensity: input.intensity,
    votingDurationHours: input.votingDurationHours,
    acceptanceExpiresAt,
    seasonId: season.id,
  });

  const participantSeed: Array<{
    battleId: string;
    userId: string;
    role: "challenger" | "opponent";
    inviteStatus: "accepted" | "pending";
  }> = [
    {
      battleId: battle.id,
      userId: challengerId,
      role: "challenger",
      inviteStatus: "accepted",
    },
  ];

  if (eligibleOpponent) {
    participantSeed.push({
      battleId: battle.id,
      userId: eligibleOpponent.userId,
      role: "opponent",
      inviteStatus: "pending",
    });
  }

  await battleParticipantRepository.createParticipants(participantSeed);

  if (eligibleOpponent) {
    await dispatchNotificationSafely({
      recipientId: eligibleOpponent.userId,
      actorId: challengerId,
      type: "battle_invite",
      entityType: "battle",
      entityId: battle.id,
      message: "You matched into a random 1v1 Roast Battle invite!",
      linkUrl: `/battles/${battle.id}`,
    });
  }

  return enrichSingleBattle(battle, challengerId);
}

/** Accept or decline a battle challenge (including open invite-code or random queue claims). */
export async function respondToBattle(
  userId: string,
  battleId: string,
  input: RespondBattleInput
): Promise<EnrichedBattleDTO> {
  const battle = await battleRepository.findById(battleId);
  if (!battle) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  const now = new Date();
  if (
    battle.status === "pending_acceptance" &&
    new Date(battle.acceptanceExpiresAt).getTime() <= now.getTime()
  ) {
    await battleRepository.markAcceptanceExpired(battle.id, now);
    throw new AppError(
      "BATTLE_EXPIRED",
      "This battle invitation has expired",
      400
    );
  }

  if (battle.status !== "pending_acceptance") {
    throw new AppError(
      "INVALID_BATTLE_STATE",
      "This battle invitation is no longer pending acceptance",
      409
    );
  }

  if (battle.mode === "group") {
    const existingParticipants = await battleParticipantRepository.findByBattleId(
      battle.id
    );
    const accepted = existingParticipants.filter(
      (p) => p.inviteStatus === "accepted"
    );

    if (input.action === "start") {
      if (battle.challengerId !== userId) {
        throw new AppError(
          "FORBIDDEN",
          "Only the group battle host can launch submissions early",
          403
        );
      }
      if (accepted.length < GROUP_MIN_PARTICIPANTS) {
        throw new AppError(
          "NOT_ENOUGH_PARTICIPANTS",
          `Group battles require at least ${GROUP_MIN_PARTICIPANTS} accepted contenders before starting`,
          400
        );
      }
      const started = await battleRepository.transitionGroupToSubmissions(
        battle.id
      );
      if (!started) {
        throw new AppError(
          "INVALID_BATTLE_STATE",
          "Group lobby state changed before starting",
          409
        );
      }
      return enrichSingleBattle(started, userId);
    }

    if (input.action === "decline") {
      throw new AppError(
        "FORBIDDEN",
        "Group lobbies do not support declining open seats",
        403
      );
    }

    if (accepted.some((p) => p.userId === userId)) {
      return enrichSingleBattle(battle, userId);
    }

    if (accepted.length >= battle.maxParticipants) {
      throw new AppError(
        "BATTLE_FULL",
        "This group roast lobby is already full",
        409
      );
    }

    for (const member of accepted) {
      const blocked = await moderationRepository.isBlockedPair(
        userId,
        member.userId
      );
      if (blocked) {
        throw new AppError(
          "BLOCKED_INTERACTION",
          "Cannot join a group lobby involving a blocked user",
          403
        );
      }
    }

    await battleParticipantRepository.ensureAcceptedParticipant({
      battleId: battle.id,
      userId,
      role: "participant",
    });

    const refreshed = await battleParticipantRepository.findByBattleId(
      battle.id
    );
    const acceptedCount = refreshed.filter(
      (p) => p.inviteStatus === "accepted"
    ).length;

    if (acceptedCount > battle.maxParticipants) {
      await battleParticipantRepository.deleteParticipant(battle.id, userId);
      throw new AppError(
        "BATTLE_FULL",
        "This group roast lobby just filled up",
        409
      );
    }

    let latestBattle = battle;
    if (acceptedCount >= battle.maxParticipants) {
      latestBattle =
        (await battleRepository.transitionGroupToSubmissions(battle.id)) ??
        battle;
    }

    await dispatchNotificationSafely({
      recipientId: battle.challengerId,
      actorId: userId,
      type: "battle_accepted",
      entityType: "battle",
      entityId: battle.id,
      message: `A contender joined your group battle (${acceptedCount}/${battle.maxParticipants}).`,
      linkUrl: `/battles/${battle.id}`,
    });

    return enrichSingleBattle(latestBattle, userId);
  }

  if (battle.challengerId === userId) {
    throw new AppError(
      "CANNOT_RESPOND_OWN",
      "Challengers cannot respond to their own invitation",
      400
    );
  }

  if (input.action === "start") {
    throw new AppError(
      "INVALID_ACTION",
      "Early start is only valid for group battle lobbies",
      400
    );
  }

  if (battle.opponentId === null) {
    if (input.action === "decline") {
      throw new AppError(
        "FORBIDDEN",
        "Only a directly invited opponent can decline a challenge",
        403
      );
    }

    if (battle.mode === "1v1_friend") {
      const providedCode = input.inviteCode?.trim().toUpperCase();
      if (!battle.inviteCode || providedCode !== battle.inviteCode) {
        throw new AppError(
          "INVALID_INVITE_CODE",
          "Valid invite code is required to join this friend battle",
          403
        );
      }
    }

    const blocked = await moderationRepository.isBlockedPair(
      userId,
      battle.challengerId
    );
    if (blocked) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "Cannot join a battle with a blocked user",
        403
      );
    }

    const claimed = await battleRepository.claimOpenSlot({
      battleId: battle.id,
      opponentId: userId,
      now,
      expectedMode: battle.mode,
      ...(battle.mode === "1v1_friend" && battle.inviteCode
        ? { expectedInviteCode: battle.inviteCode }
        : {}),
    });

    if (!claimed) {
      throw new AppError(
        "BATTLE_ALREADY_CLAIMED",
        "Another opponent already claimed this battle slot",
        409
      );
    }

    await battleParticipantRepository.ensureAcceptedParticipant({
      battleId: claimed.id,
      userId,
      role: "opponent",
    });

    await dispatchNotificationSafely({
      recipientId: claimed.challengerId,
      actorId: userId,
      type: "battle_accepted",
      entityType: "battle",
      entityId: claimed.id,
      message: "Your 1v1 battle invite was accepted! Submit your bio.",
      linkUrl: `/battles/${claimed.id}`,
    });

    return enrichSingleBattle(claimed, userId);
  }

  if (battle.opponentId !== userId) {
    throw new AppError(
      "FORBIDDEN",
      "Only the invited opponent can respond to this challenge",
      403
    );
  }

  if (input.action === "accept") {
    const blocked = await moderationRepository.isBlockedPair(
      userId,
      battle.challengerId
    );
    if (blocked) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "Cannot accept a battle from a blocked user",
        403
      );
    }
  }

  const nextStatus =
    input.action === "accept" ? "awaiting_submissions" : "declined";
  const updated = await battleRepository.transitionTargetedResponse({
    battleId: battle.id,
    opponentId: userId,
    nextStatus,
    now,
  });

  if (!updated) {
    throw new AppError(
      "INVALID_BATTLE_STATE",
      "Battle invitation state changed before response was recorded",
      409
    );
  }

  await battleParticipantRepository.updateInviteStatus({
    battleId: battle.id,
    userId,
    inviteStatus: input.action === "accept" ? "accepted" : "declined",
  });

  if (input.action === "accept") {
    await dispatchNotificationSafely({
      recipientId: updated.challengerId,
      actorId: userId,
      type: "battle_accepted",
      entityType: "battle",
      entityId: updated.id,
      message: "Your 1v1 battle challenge was accepted! Submit your bio.",
      linkUrl: `/battles/${updated.id}`,
    });
  }

  return enrichSingleBattle(updated, userId);
}

/** Submit participant bio/profile consent; auto-generates paired AI roasts when both fighters are ready. */
export async function submitBattleBio(
  userId: string,
  battleId: string,
  input: SubmitBattleBioInput
): Promise<EnrichedBattleDTO> {
  await consumeRateLimit({
    namespace: "battles:submit",
    identifier: userId,
    limit: 20,
    windowSeconds: 3600,
  });

  const battle = await battleRepository.findById(battleId);
  if (!battle) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  if (battle.status !== "awaiting_submissions") {
    throw new AppError(
      "INVALID_BATTLE_STATE",
      "Submissions are closed or awaiting opponent acceptance",
      409
    );
  }

  const participant = await battleParticipantRepository.findByBattleAndUser(
    battle.id,
    userId
  );
  if (!participant || participant.inviteStatus !== "accepted") {
    throw new AppError(
      "FORBIDDEN",
      "Only accepted battle participants can submit battle material",
      403
    );
  }

  const safeSubmittedBio =
    input.bio && input.bio.length > 0
      ? assertSafeText(input.bio, "user_input")
      : null;

  await battleParticipantRepository.recordBioSubmission({
    battleId: battle.id,
    userId,
    submittedBio: safeSubmittedBio,
    useProfileInfo: input.useProfileInfo,
    submittedAt: new Date(),
  });

  const participants = await battleParticipantRepository.findByBattleId(
    battle.id
  );
  const acceptedParticipants = participants.filter(
    (p) => p.inviteStatus === "accepted"
  );

  if (battle.mode === "group") {
    if (
      acceptedParticipants.length < GROUP_MIN_PARTICIPANTS ||
      acceptedParticipants.some((p) => !p.hasSubmitted)
    ) {
      return enrichSingleBattle(battle, userId);
    }

    const profilesMap = new Map(
      await Promise.all(
        acceptedParticipants.map(async (p) => [
          p.userId,
          await profileRepository.findByUserId(p.userId),
        ] as const)
      )
    );

    const fighterInputs = acceptedParticipants.map((p, idx) => {
      const prof = profilesMap.get(p.userId);
      const displayName = prof?.displayName ?? `Fighter ${idx + 1}`;
      const username = prof?.username ?? `fighter_${idx + 1}`;
      return {
        userId: p.userId,
        username,
        displayName,
        roastMaterial: resolveParticipantRoastMaterial({
          submittedBio: p.submittedBio,
          useProfileInfo: p.useProfileInfo,
          profileBio: prof?.bio ?? "",
          displayName,
          username,
        }),
      };
    });

    const generated = await generateGroupBattleRoastsFromOpenRouter({
      topicOrPrompt: battle.topicOrPrompt,
      style: battle.style,
      intensity: battle.intensity,
      participants: fighterInputs.map((f) => ({
        username: f.username,
        displayName: f.displayName,
        roastMaterial: f.roastMaterial,
      })),
    });

    const byUsername = new Map(
      generated.roasts.map((item) => [item.username.toLowerCase(), item])
    );

    await Promise.all(
      fighterInputs.map((fighter, idx) => {
        const matched =
          byUsername.get(fighter.username.toLowerCase()) ??
          generated.roasts[idx] ??
          generated.roasts[0]!;
        return battleParticipantRepository.saveGeneratedRoast({
          battleId: battle.id,
          userId: fighter.userId,
          roastAngle: matched.angle,
          roastContent: matched.content,
        });
      })
    );
  } else {
    const challenger = acceptedParticipants.find((p) => p.role === "challenger");
    const opponent = acceptedParticipants.find((p) => p.role === "opponent");

    if (
      !challenger ||
      !opponent ||
      !challenger.hasSubmitted ||
      !opponent.hasSubmitted
    ) {
      return enrichSingleBattle(battle, userId);
    }

    const [challengerProfile, opponentProfile] = await Promise.all([
      profileRepository.findByUserId(challenger.userId),
      profileRepository.findByUserId(opponent.userId),
    ]);

    const generated = await generateBattleRoastsFromOpenRouter({
      topicOrPrompt: battle.topicOrPrompt,
      style: battle.style,
      intensity: battle.intensity,
      challenger: {
        displayName: challengerProfile?.displayName ?? "Challenger",
        username: challengerProfile?.username ?? "challenger",
        roastMaterial: resolveParticipantRoastMaterial({
          submittedBio: challenger.submittedBio,
          useProfileInfo: challenger.useProfileInfo,
          profileBio: challengerProfile?.bio ?? "",
          displayName: challengerProfile?.displayName ?? "Challenger",
          username: challengerProfile?.username ?? "challenger",
        }),
      },
      opponent: {
        displayName: opponentProfile?.displayName ?? "Opponent",
        username: opponentProfile?.username ?? "opponent",
        roastMaterial: resolveParticipantRoastMaterial({
          submittedBio: opponent.submittedBio,
          useProfileInfo: opponent.useProfileInfo,
          profileBio: opponentProfile?.bio ?? "",
          displayName: opponentProfile?.displayName ?? "Opponent",
          username: opponentProfile?.username ?? "opponent",
        }),
      },
    });

    await Promise.all([
      battleParticipantRepository.saveGeneratedRoast({
        battleId: battle.id,
        userId: challenger.userId,
        roastAngle: generated.pair.challengerRoast.angle,
        roastContent: generated.pair.challengerRoast.content,
      }),
      battleParticipantRepository.saveGeneratedRoast({
        battleId: battle.id,
        userId: opponent.userId,
        roastAngle: generated.pair.opponentRoast.angle,
        roastContent: generated.pair.opponentRoast.content,
      }),
    ]);
  }

  const votingStartsAt = new Date();
  const votingEndsAt = new Date(
    votingStartsAt.getTime() + battle.votingDurationHours * 3600_000
  );
  const season = await seasonRepository.getOrEnsureActiveSeason();

  const opened = await battleRepository.transitionToVotingOpen({
    battleId: battle.id,
    votingStartsAt,
    votingEndsAt,
    seasonId: battle.seasonId ?? season.id,
  });

  const latest = opened ?? (await battleRepository.findById(battle.id)) ?? battle;
  return enrichSingleBattle(latest, userId);
}

/** Deterministically finalize an expired voting battle with idempotent PointLedger rewards. */
export async function finalizeBattle(
  battleId: string,
  viewerUserId?: string | null
): Promise<EnrichedBattleDTO> {
  const existing = await battleRepository.findById(battleId);
  if (!existing) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  if (existing.status === "finalized") {
    return enrichSingleBattle(existing, viewerUserId);
  }

  if (existing.status !== "voting_open" && existing.status !== "finalizing") {
    throw new AppError(
      "INVALID_BATTLE_STATE",
      `Cannot finalize a battle in '${existing.status}' state`,
      409
    );
  }

  const now = new Date();
  if (
    !existing.votingEndsAt ||
    new Date(existing.votingEndsAt).getTime() > now.getTime()
  ) {
    throw new AppError(
      "VOTING_STILL_OPEN",
      "Battle voting window has not ended yet",
      400
    );
  }

  const locked = await battleRepository.acquireFinalizeLock({
    battleId: existing.id,
    now,
  });

  if (!locked) {
    // Another caller currently holds the finalizing lock; wait briefly for completion.
    for (let attempt = 0; attempt < 15; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      const latest = await battleRepository.findById(existing.id);
      if (latest?.status === "finalized") {
        return enrichSingleBattle(latest, viewerUserId);
      }
    }
    throw new AppError(
      "FINALIZATION_IN_PROGRESS",
      "Battle finalization is currently in progress. Please refresh shortly.",
      409
    );
  }

  const participants = await battleParticipantRepository.findByBattleId(
    locked.id
  );
  const acceptedParticipants = participants.filter(
    (p) => p.inviteStatus === "accepted"
  );
  const season = locked.seasonId
    ? { id: locked.seasonId }
    : await seasonRepository.getOrEnsureActiveSeason();

  let winnerUserId: string | null = null;
  let isDraw = false;
  const drawParticipantIds = new Set<string>();

  if (acceptedParticipants.length >= 2) {
    const sorted = [...acceptedParticipants].sort(
      (a, b) => b.battleVoteScore - a.battleVoteScore
    );
    const topScore = sorted[0]!.battleVoteScore;
    const topTied = sorted.filter((p) => p.battleVoteScore === topScore);

    if (topTied.length === 1) {
      winnerUserId = topTied[0]!.userId;
    } else {
      isDraw = true;
      for (const p of topTied) {
        drawParticipantIds.add(p.userId);
      }
    }
  } else {
    isDraw = true;
    for (const p of acceptedParticipants) {
      drawParticipantIds.add(p.userId);
    }
  }

  for (const participant of acceptedParticipants) {
    const isParticipantWinner =
      !isDraw && winnerUserId !== null && participant.userId === winnerUserId;
    const isParticipantDraw = isDraw && drawParticipantIds.has(participant.userId);

    if (isParticipantDraw) {
      const ledger = await pointLedgerRepository.recordEntry({
        userId: participant.userId,
        seasonId: season.id,
        delta: BATTLE_SCORING.draw,
        reason: "battle_draw",
        sourceType: "battle",
        sourceId: locked.id,
        idempotencyKey: `battle_finalize:${locked.id}:${participant.userId}`,
      });

      if (ledger.inserted) {
        await profileRepository.recordBattleLossOrDraw(
          participant.userId,
          "draw"
        );
        await profileRepository.applyPointsDelta({
          userId: participant.userId,
          allTimeDelta: BATTLE_SCORING.draw,
          seasonDelta: BATTLE_SCORING.draw,
        });
      }

      await battleParticipantRepository.recordFinalOutcome({
        battleId: locked.id,
        userId: participant.userId,
        pointsAwarded: BATTLE_SCORING.draw,
        result: "draw",
      });
    } else if (isParticipantWinner) {
      const baseLedger = await pointLedgerRepository.recordEntry({
        userId: participant.userId,
        seasonId: season.id,
        delta: BATTLE_SCORING.winBase,
        reason: "battle_win",
        sourceType: "battle",
        sourceId: locked.id,
        idempotencyKey: `battle_finalize:${locked.id}:${participant.userId}`,
      });

      let totalPointsAwarded: number = BATTLE_SCORING.winBase;

      if (baseLedger.inserted) {
        const streakState = await profileRepository.incrementBattleWinStreak(
          participant.userId
        );
        const newStreak = streakState?.currentStreak ?? 1;
        const winAward = computeBattleWinAward(newStreak);
        totalPointsAwarded = winAward.totalPoints;

        if (winAward.streakBonus > 0) {
          await pointLedgerRepository.recordEntry({
            userId: participant.userId,
            seasonId: season.id,
            delta: winAward.streakBonus,
            reason: "streak_bonus",
            sourceType: "battle",
            sourceId: locked.id,
            idempotencyKey: `battle_streak:${locked.id}:${participant.userId}`,
          });
        }

        const earnedBadges = resolveBattleBadges({
          result: "win",
          newStreak,
        });

        await profileRepository.applyPointsDelta({
          userId: participant.userId,
          allTimeDelta: winAward.totalPoints,
          seasonDelta: winAward.totalPoints,
          addBadges: earnedBadges,
        });
      }

      await battleParticipantRepository.recordFinalOutcome({
        battleId: locked.id,
        userId: participant.userId,
        pointsAwarded: totalPointsAwarded,
        result: "win",
      });
    } else {
      const lossLedger = await pointLedgerRepository.recordEntry({
        userId: participant.userId,
        seasonId: season.id,
        delta: BATTLE_SCORING.participationLoss,
        reason: "battle_participation",
        sourceType: "battle",
        sourceId: locked.id,
        idempotencyKey: `battle_finalize:${locked.id}:${participant.userId}`,
      });

      if (lossLedger.inserted) {
        await profileRepository.recordBattleLossOrDraw(
          participant.userId,
          "loss"
        );
        await profileRepository.applyPointsDelta({
          userId: participant.userId,
          allTimeDelta: BATTLE_SCORING.participationLoss,
          seasonDelta: BATTLE_SCORING.participationLoss,
        });
      }

      await battleParticipantRepository.recordFinalOutcome({
        battleId: locked.id,
        userId: participant.userId,
        pointsAwarded: BATTLE_SCORING.participationLoss,
        result: "loss",
      });
    }
  }

  const completed =
    (await battleRepository.completeFinalization({
      battleId: locked.id,
      winnerUserId,
      isDraw,
      finalizedAt: new Date(),
    })) ??
    (await battleRepository.findById(locked.id)) ??
    locked;

  await Promise.all(
    acceptedParticipants.map((participant) =>
      dispatchNotificationSafely({
        recipientId: participant.userId,
        type: "battle_finalized",
        entityType: "battle",
        entityId: completed.id,
        message: isDraw
          ? "Your 1v1 Roast Battle ended in a Draw (+20 pts)."
          : participant.userId === winnerUserId
            ? "Victory! Your 1v1 Roast Battle was finalized — check your points & rank!"
            : "Your 1v1 Roast Battle finished — check the final vote tally!",
        linkUrl: `/battles/${completed.id}`,
      })
    )
  );

  return enrichSingleBattle(completed, viewerUserId);
}

/** Retrieve a single battle with lazy expiration/finalization and mutual-block filtering. */
export async function getBattleDetail(
  battleId: string,
  viewerUserId?: string | null,
  inviteCode?: string
): Promise<EnrichedBattleDTO> {
  let battle = await battleRepository.findById(battleId);
  if (!battle) {
    throw new AppError("BATTLE_NOT_FOUND", "Battle not found", 404);
  }

  const now = new Date();
  if (
    battle.status === "pending_acceptance" &&
    new Date(battle.acceptanceExpiresAt).getTime() <= now.getTime()
  ) {
    await battleRepository.markAcceptanceExpired(battle.id, now);
    battle = (await battleRepository.findById(battle.id)) ?? battle;
  }

  if (
    battle.status === "voting_open" &&
    battle.votingEndsAt &&
    new Date(battle.votingEndsAt).getTime() <= now.getTime()
  ) {
    try {
      return await finalizeBattle(battle.id, viewerUserId);
    } catch {
      battle = (await battleRepository.findById(battle.id)) ?? battle;
    }
  }

  if (viewerUserId) {
    const blockedChallenger = await moderationRepository.isBlockedPair(
      viewerUserId,
      battle.challengerId
    );
    const blockedOpponent = battle.opponentId
      ? await moderationRepository.isBlockedPair(viewerUserId, battle.opponentId)
      : false;
    if (blockedChallenger || blockedOpponent) {
      throw new AppError(
        "BLOCKED_INTERACTION",
        "This battle involves a blocked user",
        403
      );
    }
  }

  const codeMatches = Boolean(
    inviteCode &&
      battle.inviteCode &&
      inviteCode.trim().toUpperCase() === battle.inviteCode
  );

  return enrichSingleBattle(battle, viewerUserId, {
    exposeInviteCode: codeMatches,
  });
}

/** List discoverable or participant-owned battles with lazy deadline finalization. */
export async function listBattles(
  query: BattleListQuery,
  viewerUserId?: string | null
): Promise<{
  items: EnrichedBattleDTO[];
  nextCursor: string | null;
  hasMore: boolean;
}> {
  if (query.inviteCode) {
    const inviteBattle = await battleRepository.findByInviteCode(
      query.inviteCode
    );
    if (!inviteBattle) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const enriched = await enrichSingleBattle(inviteBattle, viewerUserId, {
      exposeInviteCode: true,
    });
    return { items: [enriched], nextCursor: null, hasMore: false };
  }

  if (query.scope === "mine" && !viewerUserId) {
    throw new AppError(
      "UNAUTHORIZED",
      "Sign in to view your personal battles",
      401
    );
  }

  const [excludeBlockedIds, participantBattleIds] = await Promise.all([
    moderationRepository.getMutualBlockedUserIds(viewerUserId),
    query.scope === "mine" && viewerUserId
      ? battleParticipantRepository.findJoinedBattleIds(viewerUserId)
      : Promise.resolve([]),
  ]);

  const page = await battleRepository.listBattles({
    status: query.status,
    mode: query.mode,
    scope: query.scope,
    viewerUserId,
    participantBattleIds,
    excludeBlockedIds,
    cursor: query.cursor,
    limit: query.limit,
  });

  const nowMs = Date.now();
  const resolvedItems: BattleDTO[] = [];
  for (const item of page.items) {
    if (
      item.status === "voting_open" &&
      item.votingEndsAt &&
      new Date(item.votingEndsAt).getTime() <= nowMs
    ) {
      try {
        await finalizeBattle(item.id, viewerUserId);
        const updated = await battleRepository.findById(item.id);
        resolvedItems.push(updated ?? item);
        continue;
      } catch {
        // Leave item as-is if concurrent finalization fails
      }
    }
    resolvedItems.push(item);
  }

  const enriched = await enrichBattles(resolvedItems, viewerUserId);
  return {
    items: enriched,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}
