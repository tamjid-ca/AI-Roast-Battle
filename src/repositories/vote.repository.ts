import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  VoteModel,
  type VoteDocument,
  type VoteReaction,
  type VoteTargetType,
} from "@/models/vote.model";

export interface VoteDTO {
  id: string;
  voterId: string;
  targetType: VoteTargetType;
  targetId: string;
  votedParticipantUserId: string | null;
  reaction: VoteReaction;
  weight: number;
  pointsGranted: number;
  createdAt: string;
}

function toVoteDTO(doc: VoteDocument & { createdAt?: Date }): VoteDTO {
  return {
    id: doc._id.toString(),
    voterId: doc.voterId.toString(),
    targetType: doc.targetType,
    targetId: doc.targetId.toString(),
    votedParticipantUserId: doc.votedParticipantUserId
      ? doc.votedParticipantUserId.toString()
      : null,
    reaction: doc.reaction,
    weight: doc.weight,
    pointsGranted: doc.pointsGranted,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export interface ViewerBattleVote {
  votedParticipantUserId: string | null;
  reaction: VoteReaction;
}

export class VoteRepository {
  async createVote(input: {
    voterId: string;
    targetType: VoteTargetType;
    targetId: string;
    votedParticipantUserId?: string | null;
    reaction: VoteReaction;
    weight: number;
    pointsGranted: number;
  }): Promise<VoteDTO> {
    await connectMongoose();
    const created = await VoteModel.create({
      voterId: new mongoose.Types.ObjectId(input.voterId),
      targetType: input.targetType,
      targetId: new mongoose.Types.ObjectId(input.targetId),
      votedParticipantUserId: input.votedParticipantUserId
        ? new mongoose.Types.ObjectId(input.votedParticipantUserId)
        : null,
      reaction: input.reaction,
      weight: input.weight,
      pointsGranted: input.pointsGranted,
    });

    return toVoteDTO(created.toObject() as VoteDocument & { createdAt?: Date });
  }

  async findViewerVotesMap(
    viewerUserId: string | null | undefined,
    targetType: VoteTargetType,
    targetIds: string[]
  ): Promise<Record<string, VoteReaction>> {
    if (!viewerUserId || !mongoose.isValidObjectId(viewerUserId)) {
      return {};
    }
    const validTargetIds = Array.from(
      new Set(targetIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validTargetIds.length === 0) return {};

    await connectMongoose();
    const docs = await VoteModel.find({
      voterId: new mongoose.Types.ObjectId(viewerUserId),
      targetType,
      targetId: { $in: validTargetIds },
    })
      .select("targetId reaction")
      .lean();

    const map: Record<string, VoteReaction> = {};
    for (const doc of docs) {
      map[doc.targetId.toString()] = doc.reaction;
    }
    return map;
  }

  async findViewerBattleVotesMap(
    viewerUserId: string | null | undefined,
    battleIds: string[]
  ): Promise<Record<string, ViewerBattleVote>> {
    if (!viewerUserId || !mongoose.isValidObjectId(viewerUserId)) {
      return {};
    }
    const validTargetIds = Array.from(
      new Set(battleIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validTargetIds.length === 0) return {};

    await connectMongoose();
    const docs = await VoteModel.find({
      voterId: new mongoose.Types.ObjectId(viewerUserId),
      targetType: "battle",
      targetId: { $in: validTargetIds },
    })
      .select("targetId votedParticipantUserId reaction")
      .lean();

    const map: Record<string, ViewerBattleVote> = {};
    for (const doc of docs) {
      map[doc.targetId.toString()] = {
        votedParticipantUserId: doc.votedParticipantUserId
          ? doc.votedParticipantUserId.toString()
          : null,
        reaction: doc.reaction,
      };
    }
    return map;
  }
}

export const voteRepository = new VoteRepository();
