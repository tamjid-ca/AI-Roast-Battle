import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  BattleParticipantModel,
  type BattleParticipantDocument,
  type ParticipantInviteStatus,
  type ParticipantResult,
  type ParticipantRole,
} from "@/models/battle-participant.model";
import type { VoteReaction } from "@/models/vote.model";

export interface BattleParticipantDTO {
  id: string;
  battleId: string;
  userId: string;
  role: ParticipantRole;
  inviteStatus: ParticipantInviteStatus;
  submittedBio: string | null;
  useProfileInfo: boolean;
  hasSubmitted: boolean;
  submittedAt: string | null;
  roastId: string | null;
  roastAngle: string | null;
  roastContent: string | null;
  voteCounts: {
    fire: number;
    mid: number;
    trash: number;
    total: number;
  };
  battleVoteScore: number;
  pointsAwarded: number;
  result: ParticipantResult;
}

function toParticipantDTO(
  doc: BattleParticipantDocument
): BattleParticipantDTO {
  const fire = doc.voteCounts?.fire ?? 0;
  const mid = doc.voteCounts?.mid ?? 0;
  const trash = doc.voteCounts?.trash ?? 0;
  return {
    id: doc._id.toString(),
    battleId: doc.battleId.toString(),
    userId: doc.userId.toString(),
    role: doc.role,
    inviteStatus: doc.inviteStatus,
    submittedBio: doc.submittedBio ?? null,
    useProfileInfo: Boolean(doc.useProfileInfo),
    hasSubmitted: Boolean(doc.hasSubmitted),
    submittedAt: doc.submittedAt ? doc.submittedAt.toISOString() : null,
    roastId: doc.roastId ? doc.roastId.toString() : null,
    roastAngle: doc.roastAngle ?? null,
    roastContent: doc.roastContent ?? null,
    voteCounts: {
      fire,
      mid,
      trash,
      total: fire + mid + trash,
    },
    battleVoteScore: doc.battleVoteScore ?? 0,
    pointsAwarded: doc.pointsAwarded ?? 0,
    result: doc.result,
  };
}

export class BattleParticipantRepository {
  async createParticipants(
    entries: Array<{
      battleId: string;
      userId: string;
      role: ParticipantRole;
      inviteStatus: ParticipantInviteStatus;
    }>
  ): Promise<BattleParticipantDTO[]> {
    await connectMongoose();
    const docs = await BattleParticipantModel.insertMany(
      entries.map((entry) => ({
        battleId: new mongoose.Types.ObjectId(entry.battleId),
        userId: new mongoose.Types.ObjectId(entry.userId),
        role: entry.role,
        inviteStatus: entry.inviteStatus,
      }))
    );

    return docs.map((doc) =>
      toParticipantDTO(doc.toObject() as BattleParticipantDocument)
    );
  }

  async ensureAcceptedParticipant(input: {
    battleId: string;
    userId: string;
    role: ParticipantRole;
  }): Promise<BattleParticipantDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.userId)
    ) {
      return null;
    }
    await connectMongoose();

    const doc = await BattleParticipantModel.findOneAndUpdate(
      {
        battleId: new mongoose.Types.ObjectId(input.battleId),
        userId: new mongoose.Types.ObjectId(input.userId),
      },
      {
        $setOnInsert: {
          battleId: new mongoose.Types.ObjectId(input.battleId),
          userId: new mongoose.Types.ObjectId(input.userId),
          role: input.role,
        },
        $set: {
          inviteStatus: "accepted",
        },
      },
      { upsert: true, new: true }
    ).lean();

    return doc ? toParticipantDTO(doc as BattleParticipantDocument) : null;
  }

  async deleteParticipant(battleId: string, userId: string): Promise<void> {
    if (
      !mongoose.isValidObjectId(battleId) ||
      !mongoose.isValidObjectId(userId)
    ) {
      return;
    }
    await connectMongoose();
    await BattleParticipantModel.deleteOne({
      battleId: new mongoose.Types.ObjectId(battleId),
      userId: new mongoose.Types.ObjectId(userId),
    });
  }

  async findJoinedBattleIds(userId: string): Promise<string[]> {
    if (!mongoose.isValidObjectId(userId)) return [];
    await connectMongoose();
    const docs = await BattleParticipantModel.find({
      userId: new mongoose.Types.ObjectId(userId),
      inviteStatus: { $in: ["accepted", "pending"] },
    })
      .select("battleId")
      .lean();
    return docs.map((d) => d.battleId.toString());
  }

  async findByBattleId(battleId: string): Promise<BattleParticipantDTO[]> {
    if (!mongoose.isValidObjectId(battleId)) return [];
    await connectMongoose();
    const docs = await BattleParticipantModel.find({
      battleId: new mongoose.Types.ObjectId(battleId),
    })
      .sort({ createdAt: 1 })
      .lean();
    return docs.map((doc) => toParticipantDTO(doc as BattleParticipantDocument));
  }

  async findByBattleIds(
    battleIds: string[]
  ): Promise<Map<string, BattleParticipantDTO[]>> {
    const map = new Map<string, BattleParticipantDTO[]>();
    const validIds = Array.from(
      new Set(battleIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validIds.length === 0) return map;
    await connectMongoose();

    const docs = await BattleParticipantModel.find({
      battleId: { $in: validIds },
    })
      .sort({ createdAt: 1 })
      .lean();

    for (const doc of docs) {
      const dto = toParticipantDTO(doc as BattleParticipantDocument);
      const list = map.get(dto.battleId) ?? [];
      list.push(dto);
      map.set(dto.battleId, list);
    }

    return map;
  }

  async findByBattleAndUser(
    battleId: string,
    userId: string
  ): Promise<BattleParticipantDTO | null> {
    if (
      !mongoose.isValidObjectId(battleId) ||
      !mongoose.isValidObjectId(userId)
    ) {
      return null;
    }
    await connectMongoose();
    const doc = await BattleParticipantModel.findOne({
      battleId: new mongoose.Types.ObjectId(battleId),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
    return doc ? toParticipantDTO(doc as BattleParticipantDocument) : null;
  }

  async updateInviteStatus(input: {
    battleId: string;
    userId: string;
    inviteStatus: ParticipantInviteStatus;
  }): Promise<BattleParticipantDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.userId)
    ) {
      return null;
    }
    await connectMongoose();
    const doc = await BattleParticipantModel.findOneAndUpdate(
      {
        battleId: new mongoose.Types.ObjectId(input.battleId),
        userId: new mongoose.Types.ObjectId(input.userId),
      },
      { $set: { inviteStatus: input.inviteStatus } },
      { new: true }
    ).lean();
    return doc ? toParticipantDTO(doc as BattleParticipantDocument) : null;
  }

  async recordBioSubmission(input: {
    battleId: string;
    userId: string;
    submittedBio: string | null;
    useProfileInfo: boolean;
    submittedAt: Date;
  }): Promise<BattleParticipantDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.userId)
    ) {
      return null;
    }
    await connectMongoose();
    const doc = await BattleParticipantModel.findOneAndUpdate(
      {
        battleId: new mongoose.Types.ObjectId(input.battleId),
        userId: new mongoose.Types.ObjectId(input.userId),
        inviteStatus: "accepted",
      },
      {
        $set: {
          submittedBio: input.submittedBio,
          useProfileInfo: input.useProfileInfo,
          hasSubmitted: true,
          submittedAt: input.submittedAt,
        },
      },
      { new: true }
    ).lean();
    return doc ? toParticipantDTO(doc as BattleParticipantDocument) : null;
  }

  async saveGeneratedRoast(input: {
    battleId: string;
    userId: string;
    roastAngle: string;
    roastContent: string;
  }): Promise<BattleParticipantDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.userId)
    ) {
      return null;
    }
    await connectMongoose();
    const doc = await BattleParticipantModel.findOneAndUpdate(
      {
        battleId: new mongoose.Types.ObjectId(input.battleId),
        userId: new mongoose.Types.ObjectId(input.userId),
        roastContent: null,
      },
      {
        $set: {
          roastAngle: input.roastAngle,
          roastContent: input.roastContent,
        },
      },
      { new: true }
    ).lean();
    return doc ? toParticipantDTO(doc as BattleParticipantDocument) : null;
  }

  async applyVoteReaction(input: {
    battleId: string;
    participantUserId: string;
    reaction: VoteReaction;
    battleVoteWeight: number;
  }): Promise<BattleParticipantDTO | null> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.participantUserId)
    ) {
      return null;
    }
    await connectMongoose();

    const doc = await BattleParticipantModel.findOneAndUpdate(
      {
        battleId: new mongoose.Types.ObjectId(input.battleId),
        userId: new mongoose.Types.ObjectId(input.participantUserId),
      },
      {
        $inc: {
          [`voteCounts.${input.reaction}`]: 1,
          battleVoteScore: input.battleVoteWeight,
        },
      },
      { new: true }
    ).lean();

    return doc ? toParticipantDTO(doc as BattleParticipantDocument) : null;
  }

  async recordFinalOutcome(input: {
    battleId: string;
    userId: string;
    pointsAwarded: number;
    result: ParticipantResult;
  }): Promise<void> {
    if (
      !mongoose.isValidObjectId(input.battleId) ||
      !mongoose.isValidObjectId(input.userId)
    ) {
      return;
    }
    await connectMongoose();
    await BattleParticipantModel.findOneAndUpdate(
      {
        battleId: new mongoose.Types.ObjectId(input.battleId),
        userId: new mongoose.Types.ObjectId(input.userId),
      },
      {
        $set: {
          pointsAwarded: input.pointsAwarded,
          result: input.result,
        },
      }
    );
  }
}

export const battleParticipantRepository = new BattleParticipantRepository();
