import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import { decodeTimeCursor, encodeCursor } from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import type { RoastIntensity, RoastStyle } from "@/lib/scoring";
import {
  BattleModel,
  type BattleDocument,
  type BattleMode,
  type BattleStatus,
} from "@/models/battle.model";

export interface BattleDTO {
  id: string;
  mode: BattleMode;
  challengerId: string;
  opponentId: string | null;
  inviteCode: string | null;
  topicOrPrompt: string;
  intensity: RoastIntensity;
  style: RoastStyle;
  status: BattleStatus;
  maxParticipants: number;
  votingDurationHours: number;
  acceptanceExpiresAt: string;
  votingStartsAt: string | null;
  votingEndsAt: string | null;
  finalizedAt: string | null;
  winnerUserId: string | null;
  isDraw: boolean;
  totalVotes: number;
  commentCount: number;
  seasonId: string | null;
  createdAt: string;
}

function toBattleDTO(doc: BattleDocument & { createdAt?: Date }): BattleDTO {
  return {
    id: doc._id.toString(),
    mode: doc.mode,
    challengerId: doc.challengerId.toString(),
    opponentId: doc.opponentId ? doc.opponentId.toString() : null,
    inviteCode: doc.inviteCode ?? null,
    topicOrPrompt: doc.topicOrPrompt,
    intensity: doc.intensity,
    style: doc.style,
    status: doc.status,
    maxParticipants: doc.maxParticipants ?? 2,
    votingDurationHours: doc.votingDurationHours,
    acceptanceExpiresAt: doc.acceptanceExpiresAt.toISOString(),
    votingStartsAt: doc.votingStartsAt
      ? doc.votingStartsAt.toISOString()
      : null,
    votingEndsAt: doc.votingEndsAt ? doc.votingEndsAt.toISOString() : null,
    finalizedAt: doc.finalizedAt ? doc.finalizedAt.toISOString() : null,
    winnerUserId: doc.winnerUserId ? doc.winnerUserId.toString() : null,
    isDraw: Boolean(doc.isDraw),
    totalVotes: doc.totalVotes ?? 0,
    commentCount: doc.commentCount ?? 0,
    seasonId: doc.seasonId ? doc.seasonId.toString() : null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class BattleRepository {
  async create(input: {
    mode: BattleMode;
    challengerId: string;
    opponentId: string | null;
    inviteCode?: string;
    topicOrPrompt: string;
    intensity: RoastIntensity;
    style: RoastStyle;
    maxParticipants?: number;
    votingDurationHours: number;
    acceptanceExpiresAt: Date;
    seasonId: string | null;
  }): Promise<BattleDTO> {
    await connectMongoose();
    const created = await BattleModel.create({
      mode: input.mode,
      challengerId: new mongoose.Types.ObjectId(input.challengerId),
      opponentId: input.opponentId
        ? new mongoose.Types.ObjectId(input.opponentId)
        : null,
      ...(input.inviteCode ? { inviteCode: input.inviteCode } : {}),
      topicOrPrompt: input.topicOrPrompt,
      intensity: input.intensity,
      style: input.style,
      status: "pending_acceptance",
      maxParticipants: input.maxParticipants ?? 2,
      votingDurationHours: input.votingDurationHours,
      acceptanceExpiresAt: input.acceptanceExpiresAt,
      seasonId: input.seasonId
        ? new mongoose.Types.ObjectId(input.seasonId)
        : null,
    });

    return toBattleDTO(created.toObject() as BattleDocument & { createdAt?: Date });
  }

  async findById(battleId: string): Promise<BattleDTO | null> {
    if (!mongoose.isValidObjectId(battleId)) return null;
    await connectMongoose();
    const doc = await BattleModel.findById(battleId).lean();
    return doc ? toBattleDTO(doc as BattleDocument & { createdAt?: Date }) : null;
  }

  async findByInviteCode(inviteCode: string): Promise<BattleDTO | null> {
    await connectMongoose();
    const doc = await BattleModel.findOne({
      inviteCode: inviteCode.trim().toUpperCase(),
    }).lean();
    return doc ? toBattleDTO(doc as BattleDocument & { createdAt?: Date }) : null;
  }

  async claimOpenSlot(input: {
    battleId: string;
    opponentId: string;
    now: Date;
    expectedMode?: BattleMode;
    expectedInviteCode?: string;
  }): Promise<BattleDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.opponentId)
    ) {
      return null;
    }
    await connectMongoose();
    const query: FilterQuery<BattleDocument> = {
      _id: new mongoose.Types.ObjectId(input.battleId),
      status: "pending_acceptance",
      opponentId: null,
      challengerId: { $ne: new mongoose.Types.ObjectId(input.opponentId) },
      acceptanceExpiresAt: { $gt: input.now },
    };
    if (input.expectedMode) {
      query.mode = input.expectedMode;
    }
    if (input.expectedInviteCode) {
      query.inviteCode = input.expectedInviteCode.trim().toUpperCase();
    }

    const updated = await BattleModel.findOneAndUpdate(
      query,
      {
        $set: {
          opponentId: new mongoose.Types.ObjectId(input.opponentId),
          status: "awaiting_submissions",
        },
      },
      { new: true }
    ).lean();

    return updated
      ? toBattleDTO(updated as BattleDocument & { createdAt?: Date })
      : null;
  }

  async findAndClaimOpenRandomBattle(input: {
    mode?: "1v1_random" | "roulette";
    viewerUserId: string;
    excludeChallengerIds: string[];
    now: Date;
  }): Promise<BattleDTO | null> {
    if (!mongoose.isValidObjectId(input.viewerUserId)) return null;
    await connectMongoose();

    const excludedIds = Array.from(
      new Set([input.viewerUserId, ...input.excludeChallengerIds])
    )
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const updated = await BattleModel.findOneAndUpdate(
      {
        mode: input.mode ?? "1v1_random",
        status: "pending_acceptance",
        opponentId: null,
        challengerId: { $nin: excludedIds },
        acceptanceExpiresAt: { $gt: input.now },
      },
      {
        $set: {
          opponentId: new mongoose.Types.ObjectId(input.viewerUserId),
          status: "awaiting_submissions",
        },
      },
      { new: true, sort: { createdAt: 1 } }
    ).lean();

    return updated
      ? toBattleDTO(updated as BattleDocument & { createdAt?: Date })
      : null;
  }

  async transitionTargetedResponse(input: {
    battleId: string;
    opponentId: string;
    nextStatus: "awaiting_submissions" | "declined";
    now: Date;
  }): Promise<BattleDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.opponentId)
    ) {
      return null;
    }
    await connectMongoose();

    const updated = await BattleModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(input.battleId),
        status: "pending_acceptance",
        opponentId: new mongoose.Types.ObjectId(input.opponentId),
        acceptanceExpiresAt: { $gt: input.now },
      },
      { $set: { status: input.nextStatus } },
      { new: true }
    ).lean();

    return updated
      ? toBattleDTO(updated as BattleDocument & { createdAt?: Date })
      : null;
  }

  async transitionGroupToSubmissions(battleId: string): Promise<BattleDTO | null> {
    if (!mongoose.isValidObjectId(battleId)) return null;
    await connectMongoose();
    const updated = await BattleModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(battleId),
        mode: "group",
        status: "pending_acceptance",
      },
      { $set: { status: "awaiting_submissions" } },
      { new: true }
    ).lean();
    return updated
      ? toBattleDTO(updated as BattleDocument & { createdAt?: Date })
      : null;
  }

  async markAcceptanceExpired(battleId: string, now: Date): Promise<void> {
    if (!mongoose.isValidObjectId(battleId)) return;
    await connectMongoose();
    await BattleModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(battleId),
        status: "pending_acceptance",
        acceptanceExpiresAt: { $lte: now },
      },
      { $set: { status: "expired" } }
    );
  }

  async transitionToVotingOpen(input: {
    battleId: string;
    votingStartsAt: Date;
    votingEndsAt: Date;
    seasonId: string | null;
  }): Promise<BattleDTO | null> {
    if (!mongoose.isValidObjectId(input.battleId)) return null;
    await connectMongoose();

    const updated = await BattleModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(input.battleId),
        status: "awaiting_submissions",
      },
      {
        $set: {
          status: "voting_open",
          votingStartsAt: input.votingStartsAt,
          votingEndsAt: input.votingEndsAt,
          seasonId: input.seasonId
            ? new mongoose.Types.ObjectId(input.seasonId)
            : null,
        },
      },
      { new: true }
    ).lean();

    return updated
      ? toBattleDTO(updated as BattleDocument & { createdAt?: Date })
      : null;
  }

  async acquireFinalizeLock(input: {
    battleId: string;
    now: Date;
  }): Promise<BattleDTO | null> {
    if (!mongoose.isValidObjectId(input.battleId)) return null;
    await connectMongoose();
    const staleThreshold = new Date(input.now.getTime() - 60_000);

    const locked = await BattleModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(input.battleId),
        votingEndsAt: { $lte: input.now },
        $or: [
          { status: "voting_open" },
          {
            status: "finalizing",
            finalizationStartedAt: { $lte: staleThreshold },
          },
        ],
      },
      {
        $set: {
          status: "finalizing",
          finalizationStartedAt: input.now,
        },
      },
      { new: true }
    ).lean();

    return locked
      ? toBattleDTO(locked as BattleDocument & { createdAt?: Date })
      : null;
  }

  async completeFinalization(input: {
    battleId: string;
    winnerUserId: string | null;
    isDraw: boolean;
    finalizedAt: Date;
  }): Promise<BattleDTO | null> {
    if (!mongoose.isValidObjectId(input.battleId)) return null;
    await connectMongoose();

    const updated = await BattleModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(input.battleId),
        status: "finalizing",
      },
      {
        $set: {
          status: "finalized",
          winnerUserId: input.winnerUserId
            ? new mongoose.Types.ObjectId(input.winnerUserId)
            : null,
          isDraw: input.isDraw,
          finalizedAt: input.finalizedAt,
        },
      },
      { new: true }
    ).lean();

    return updated
      ? toBattleDTO(updated as BattleDocument & { createdAt?: Date })
      : null;
  }

  async incrementTotalVotes(battleId: string): Promise<number> {
    if (!mongoose.isValidObjectId(battleId)) return 0;
    await connectMongoose();
    const updated = await BattleModel.findByIdAndUpdate(
      battleId,
      { $inc: { totalVotes: 1 } },
      { new: true }
    )
      .select("totalVotes")
      .lean();
    return updated?.totalVotes ?? 0;
  }

  async incrementCommentCount(battleId: string, delta = 1): Promise<number> {
    if (!mongoose.isValidObjectId(battleId)) return 0;
    await connectMongoose();
    const updated = await BattleModel.findByIdAndUpdate(
      battleId,
      { $inc: { commentCount: delta } },
      { new: true }
    )
      .select("commentCount")
      .lean();
    return updated?.commentCount ?? 0;
  }

  async listBattles(input: {
    status: "all" | "pending_acceptance" | "awaiting_submissions" | "voting_open" | "finalized";
    mode?: "all" | BattleMode;
    viewerUserId?: string | null;
    participantBattleIds?: string[];
    scope: "public" | "mine";
    excludeBlockedIds?: string[];
    cursor?: string;
    limit: number;
  }): Promise<{
    items: BattleDTO[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    await connectMongoose();

    const query: FilterQuery<BattleDocument> = {};
    const excludedObjectIds = (input.excludeBlockedIds ?? [])
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    if (input.mode && input.mode !== "all") {
      query.mode = input.mode;
    }

    if (input.scope === "mine" && input.viewerUserId && mongoose.isValidObjectId(input.viewerUserId)) {
      const uid = new mongoose.Types.ObjectId(input.viewerUserId);
      const joinedIds = (input.participantBattleIds ?? [])
        .filter((id) => mongoose.isValidObjectId(id))
        .map((id) => new mongoose.Types.ObjectId(id));

      query.$or = [
        { challengerId: uid },
        { opponentId: uid },
        ...(joinedIds.length > 0 ? [{ _id: { $in: joinedIds } }] : []),
      ];
      if (input.status !== "all") {
        query.status = input.status;
      } else {
        query.status = {
          $in: [
            "pending_acceptance",
            "awaiting_submissions",
            "voting_open",
            "finalizing",
            "finalized",
          ],
        };
      }
    } else {
      if (input.status !== "all") {
        query.status = input.status;
      } else {
        query.status = {
          $in: [
            "voting_open",
            "finalizing",
            "finalized",
            "awaiting_submissions",
            "pending_acceptance",
          ],
        };
      }
    }

    if (excludedObjectIds.length > 0) {
      query.challengerId = { $nin: excludedObjectIds };
      query.$and = [
        {
          $or: [
            { opponentId: null },
            { opponentId: { $nin: excludedObjectIds } },
          ],
        },
      ];
    }

    const decoded = decodeTimeCursor(input.cursor);
    if (decoded) {
      const cursorClause = {
        $or: [
          { createdAt: { $lt: decoded.createdAt } },
          { createdAt: decoded.createdAt, _id: { $lt: decoded.id } },
        ],
      };
      query.$and = [...(query.$and ?? []), cursorClause];
    }

    const docs = await BattleModel.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(input.limit + 1)
      .lean();

    const hasMore = docs.length > input.limit;
    const sliced = hasMore ? docs.slice(0, input.limit) : docs;
    const items = sliced.map((doc) =>
      toBattleDTO(doc as BattleDocument & { createdAt?: Date })
    );
    const last = items[items.length - 1];

    return {
      items,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.id })
          : null,
      hasMore,
    };
  }
}

export const battleRepository = new BattleRepository();
