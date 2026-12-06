import "server-only";
import mongoose, { type FilterQuery } from "mongoose";
import {
  decodeScoreCursor,
  decodeTimeCursor,
  encodeCursor,
} from "@/lib/cursor";
import { connectMongoose } from "@/lib/db/mongoose";
import type { RoastIntensity, RoastStyle } from "@/lib/scoring";
import {
  RoastModel,
  type ModerationStatus,
  type RoastDocument,
  type RoastVisibility,
} from "@/models/roast.model";
import type { VoteReaction } from "@/models/vote.model";
import type { MediaAssetDTO } from "@/repositories/roast-generation.repository";

export interface RoastDTO {
  id: string;
  authorId: string;
  subjectUserId: string | null;
  roastType: string;
  arenaRequestId: string | null;
  generationId: string | null;
  candidateId: string | null;
  content: string;
  angle: string;
  style: RoastStyle;
  intensity: RoastIntensity;
  isAiGenerated: boolean;
  visibility: RoastVisibility;
  moderationStatus: ModerationStatus;
  mediaAsset: MediaAssetDTO | null;
  voteCounts: {
    fire: number;
    mid: number;
    trash: number;
    total: number;
  };
  score: number;
  commentCount: number;
  saveCount: number;
  createdAt: string;
}

function toRoastDTO(doc: RoastDocument & { createdAt?: Date }): RoastDTO {
  return {
    id: doc._id.toString(),
    authorId: doc.authorId.toString(),
    subjectUserId: doc.subjectUserId ? doc.subjectUserId.toString() : null,
    roastType: doc.roastType,
    arenaRequestId: doc.arenaRequestId ? doc.arenaRequestId.toString() : null,
    generationId: doc.generationId ? doc.generationId.toString() : null,
    candidateId: doc.candidateId ?? null,
    content: doc.content,
    angle: doc.angle ?? "Observational",
    style: doc.style,
    intensity: doc.intensity,
    isAiGenerated: doc.isAiGenerated,
    visibility: doc.visibility,
    moderationStatus: doc.moderationStatus,
    mediaAsset: doc.mediaAsset
      ? {
          publicId: doc.mediaAsset.publicId,
          secureUrl: doc.mediaAsset.secureUrl,
          consentConfirmed: doc.mediaAsset.consentConfirmed,
          retentionExpiresAt: doc.mediaAsset.retentionExpiresAt
            ? doc.mediaAsset.retentionExpiresAt.toISOString()
            : null,
        }
      : null,
    voteCounts: {
      fire: doc.voteCounts?.fire ?? 0,
      mid: doc.voteCounts?.mid ?? 0,
      trash: doc.voteCounts?.trash ?? 0,
      total: doc.voteCounts?.total ?? 0,
    },
    score: doc.score ?? 0,
    commentCount: doc.commentCount ?? 0,
    saveCount: doc.saveCount ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class RoastRepository {
  async createFromGeneration(input: {
    authorId: string;
    roastType?: "ai_solo" | "selfie_roast";
    generationId: string;
    candidateId: string;
    content: string;
    angle: string;
    style: RoastStyle;
    intensity: RoastIntensity;
    visibility: "public" | "private";
    mediaAsset?: MediaAssetDTO | null;
  }): Promise<RoastDTO> {
    await connectMongoose();
    const created = await RoastModel.create({
      authorId: new mongoose.Types.ObjectId(input.authorId),
      subjectUserId: new mongoose.Types.ObjectId(input.authorId),
      roastType: input.roastType ?? "ai_solo",
      generationId: new mongoose.Types.ObjectId(input.generationId),
      candidateId: input.candidateId,
      content: input.content,
      angle: input.angle,
      style: input.style,
      intensity: input.intensity,
      isAiGenerated: true,
      visibility: input.visibility,
      moderationStatus: "active",
      mediaAsset: input.mediaAsset
        ? {
            publicId: input.mediaAsset.publicId,
            secureUrl: input.mediaAsset.secureUrl,
            consentConfirmed: input.mediaAsset.consentConfirmed,
            retentionExpiresAt: input.mediaAsset.retentionExpiresAt
              ? new Date(input.mediaAsset.retentionExpiresAt)
              : null,
          }
        : null,
    });

    return toRoastDTO(created.toObject() as RoastDocument & { createdAt?: Date });
  }

  async findByAuthorGenerationCandidate(
    authorId: string,
    generationId: string,
    candidateId: string
  ): Promise<RoastDTO | null> {
    if (
      !mongoose.isValidObjectId(authorId) ||
      !mongoose.isValidObjectId(generationId)
    ) {
      return null;
    }
    await connectMongoose();
    const doc = await RoastModel.findOne({
      authorId,
      generationId,
      candidateId,
      moderationStatus: { $ne: "removed" },
    }).lean();
    return doc ? toRoastDTO(doc as RoastDocument & { createdAt?: Date }) : null;
  }

  async findActiveById(roastId: string): Promise<RoastDTO | null> {
    if (!mongoose.isValidObjectId(roastId)) return null;
    await connectMongoose();
    const doc = await RoastModel.findOne({
      _id: roastId,
      moderationStatus: "active",
    }).lean();
    return doc ? toRoastDTO(doc as RoastDocument & { createdAt?: Date }) : null;
  }

  async listByAuthor(authorId: string, limit = 20): Promise<RoastDTO[]> {
    if (!mongoose.isValidObjectId(authorId)) return [];
    await connectMongoose();
    const docs = await RoastModel.find({
      authorId,
      moderationStatus: { $ne: "removed" },
    })
      .sort({ createdAt: -1 })
      .limit(Math.min(50, Math.max(1, limit)))
      .lean();

    return docs.map((doc) =>
      toRoastDTO(doc as RoastDocument & { createdAt?: Date })
    );
  }

  async updateVisibilityOwned(
    roastId: string,
    authorId: string,
    visibility: "public" | "private"
  ): Promise<RoastDTO | null> {
    if (!mongoose.isValidObjectId(roastId) || !mongoose.isValidObjectId(authorId)) {
      return null;
    }
    await connectMongoose();
    const updated = await RoastModel.findOneAndUpdate(
      {
        _id: roastId,
        authorId,
        moderationStatus: { $ne: "removed" },
      },
      { $set: { visibility } },
      { new: true }
    ).lean();

    return updated
      ? toRoastDTO(updated as RoastDocument & { createdAt?: Date })
      : null;
  }

  async softDeleteOwned(
    roastId: string,
    authorId: string
  ): Promise<{ deleted: boolean; mediaPublicId: string | null }> {
    if (!mongoose.isValidObjectId(roastId) || !mongoose.isValidObjectId(authorId)) {
      return { deleted: false, mediaPublicId: null };
    }
    await connectMongoose();
    const doc = await RoastModel.findOneAndUpdate(
      {
        _id: roastId,
        authorId,
        moderationStatus: { $ne: "removed" },
      },
      { $set: { moderationStatus: "removed", visibility: "private" } },
      { new: false }
    ).lean();

    if (!doc) {
      return { deleted: false, mediaPublicId: null };
    }

    return {
      deleted: true,
      mediaPublicId: doc.mediaAsset?.publicId ?? null,
    };
  }

  async clearMediaAssetByPublicId(
    authorId: string,
    publicId: string
  ): Promise<void> {
    if (!mongoose.isValidObjectId(authorId)) return;
    await connectMongoose();
    await RoastModel.updateMany(
      {
        authorId: new mongoose.Types.ObjectId(authorId),
        "mediaAsset.publicId": publicId,
      },
      { $set: { mediaAsset: null } }
    );
  }

  async createArenaRoast(input: {
    authorId: string;
    subjectUserId: string;
    arenaRequestId: string;
    content: string;
    style: RoastStyle;
  }): Promise<RoastDTO> {
    await connectMongoose();
    const created = await RoastModel.create({
      authorId: new mongoose.Types.ObjectId(input.authorId),
      subjectUserId: new mongoose.Types.ObjectId(input.subjectUserId),
      arenaRequestId: new mongoose.Types.ObjectId(input.arenaRequestId),
      roastType: "arena_roast",
      content: input.content,
      angle: "Arena",
      style: input.style,
      intensity: "savage",
      isAiGenerated: false,
      visibility: "public",
      moderationStatus: "active",
    });

    return toRoastDTO(created.toObject() as RoastDocument & { createdAt?: Date });
  }

  async createRevengeRoast(input: {
    authorId: string;
    subjectUserId: string | null;
    arenaRequestId: string;
    parentRoastId: string | null;
    content: string;
    style: RoastStyle;
  }): Promise<RoastDTO> {
    await connectMongoose();
    const created = await RoastModel.create({
      authorId: new mongoose.Types.ObjectId(input.authorId),
      subjectUserId: input.subjectUserId
        ? new mongoose.Types.ObjectId(input.subjectUserId)
        : null,
      arenaRequestId: new mongoose.Types.ObjectId(input.arenaRequestId),
      parentRoastId:
        input.parentRoastId && mongoose.isValidObjectId(input.parentRoastId)
          ? new mongoose.Types.ObjectId(input.parentRoastId)
          : null,
      roastType: "revenge",
      content: input.content,
      angle: "Revenge",
      style: input.style,
      intensity: "savage",
      isAiGenerated: false,
      visibility: "public",
      moderationStatus: "active",
    });

    return toRoastDTO(created.toObject() as RoastDocument & { createdAt?: Date });
  }

  async findByIds(roastIds: string[]): Promise<Map<string, RoastDTO>> {
    const map = new Map<string, RoastDTO>();
    const validIds = Array.from(
      new Set(roastIds.filter((id) => mongoose.isValidObjectId(id)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validIds.length === 0) return map;
    await connectMongoose();
    const docs = await RoastModel.find({
      _id: { $in: validIds },
      moderationStatus: "active",
    }).lean();

    for (const doc of docs) {
      const dto = toRoastDTO(doc as RoastDocument & { createdAt?: Date });
      map.set(dto.id, dto);
    }
    return map;
  }

  async listPublicFeed(input: {
    sort: "recent" | "top";
    cursor?: string;
    limit: number;
    excludeUserIds?: string[];
  }): Promise<{ items: RoastDTO[]; nextCursor: string | null; hasMore: boolean }> {
    await connectMongoose();
    const limit = Math.min(30, Math.max(1, input.limit));
    const excludedObjectIds = (input.excludeUserIds ?? [])
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const andConditions: FilterQuery<RoastDocument>[] = [
      { visibility: "public", moderationStatus: "active" },
    ];

    if (excludedObjectIds.length > 0) {
      andConditions.push({ authorId: { $nin: excludedObjectIds } });
      andConditions.push({
        $or: [
          { subjectUserId: null },
          { subjectUserId: { $nin: excludedObjectIds } },
        ],
      });
    }

    if (input.sort === "top") {
      const parsed = decodeScoreCursor(input.cursor);
      if (parsed) {
        andConditions.push({
          $or: [
            { score: { $lt: parsed.score } },
            { score: parsed.score, createdAt: { $lt: parsed.createdAt } },
            {
              score: parsed.score,
              createdAt: parsed.createdAt,
              _id: { $lt: parsed.id },
            },
          ],
        });
      }
    } else {
      const parsed = decodeTimeCursor(input.cursor);
      if (parsed) {
        andConditions.push({
          $or: [
            { createdAt: { $lt: parsed.createdAt } },
            { createdAt: parsed.createdAt, _id: { $lt: parsed.id } },
          ],
        });
      }
    }

    const docs = await RoastModel.find(
      andConditions.length === 1 ? andConditions[0]! : { $and: andConditions }
    )
      .sort(
        input.sort === "top"
          ? { score: -1, createdAt: -1, _id: -1 }
          : { createdAt: -1, _id: -1 }
      )
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const sliced = docs.slice(0, limit);
    const items = sliced.map((doc) =>
      toRoastDTO(doc as RoastDocument & { createdAt?: Date })
    );

    const last = items[items.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor(
            input.sort === "top"
              ? { score: last.score, createdAt: last.createdAt, id: last.id }
              : { createdAt: last.createdAt, id: last.id }
          )
        : null;

    return { items, nextCursor, hasMore };
  }

  async listByArenaRequest(
    arenaRequestId: string,
    excludeUserIds: string[] = [],
    limit = 20
  ): Promise<RoastDTO[]> {
    if (!mongoose.isValidObjectId(arenaRequestId)) return [];
    await connectMongoose();
    const excludedObjectIds = excludeUserIds
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const filter: FilterQuery<RoastDocument> = {
      arenaRequestId,
      visibility: "public",
      moderationStatus: "active",
      ...(excludedObjectIds.length > 0
        ? { authorId: { $nin: excludedObjectIds } }
        : {}),
    };

    const docs = await RoastModel.find(filter)
      .sort({ score: -1, createdAt: -1 })
      .limit(Math.min(50, Math.max(1, limit)))
      .lean();

    return docs.map((doc) =>
      toRoastDTO(doc as RoastDocument & { createdAt?: Date })
    );
  }

  async incrementCommentCount(roastId: string, delta = 1): Promise<void> {
    if (!mongoose.isValidObjectId(roastId)) return;
    await connectMongoose();
    await RoastModel.updateOne(
      { _id: roastId },
      { $inc: { commentCount: delta } }
    );
  }

  async setModerationStatus(
    roastId: string,
    status: ModerationStatus
  ): Promise<RoastDTO | null> {
    if (!mongoose.isValidObjectId(roastId)) return null;
    await connectMongoose();
    const updated = await RoastModel.findByIdAndUpdate(
      roastId,
      { $set: { moderationStatus: status } },
      { new: true }
    ).lean();
    return updated
      ? toRoastDTO(updated as RoastDocument & { createdAt?: Date })
      : null;
  }

  async applyVoteReaction(
    roastId: string,
    reaction: VoteReaction,
    roastWeight: number
  ): Promise<RoastDTO | null> {
    if (!mongoose.isValidObjectId(roastId)) return null;
    await connectMongoose();
    const updated = await RoastModel.findOneAndUpdate(
      { _id: roastId, moderationStatus: "active" },
      {
        $inc: {
          [`voteCounts.${reaction}`]: 1,
          "voteCounts.total": 1,
          score: roastWeight,
        },
      },
      { new: true }
    ).lean();
    return updated
      ? toRoastDTO(updated as RoastDocument & { createdAt?: Date })
      : null;
  }

  async adjustSaveCount(roastId: string, delta: number): Promise<number> {
    if (!mongoose.isValidObjectId(roastId)) return 0;
    await connectMongoose();
    const updated = await RoastModel.findByIdAndUpdate(
      roastId,
      [
        {
          $set: {
            saveCount: {
              $max: [0, { $add: [{ $ifNull: ["$saveCount", 0] }, delta] }],
            },
          },
        },
      ] as unknown as mongoose.UpdateQuery<RoastDocument>,
      { new: true }
    )
      .select("saveCount")
      .lean();
    return updated?.saveCount ?? 0;
  }

  async findOrPickRoastOfTheDay(utcDateKey: string): Promise<RoastDTO | null> {
    await connectMongoose();

    const existing = await RoastModel.findOne({
      featuredDate: utcDateKey,
      visibility: "public",
      moderationStatus: "active",
    })
      .sort({ score: -1, createdAt: -1 })
      .lean();

    if (existing) {
      return toRoastDTO(existing as RoastDocument & { createdAt?: Date });
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
    let candidate = await RoastModel.findOne({
      visibility: "public",
      moderationStatus: "active",
      createdAt: { $gte: sevenDaysAgo },
    })
      .sort({ score: -1, "voteCounts.fire": -1, createdAt: -1 })
      .lean();

    if (!candidate) {
      candidate = await RoastModel.findOne({
        visibility: "public",
        moderationStatus: "active",
      })
        .sort({ score: -1, "voteCounts.fire": -1, createdAt: -1 })
        .lean();
    }

    if (!candidate) return null;

    const updated = await RoastModel.findByIdAndUpdate(
      candidate._id,
      { $set: { featuredDate: utcDateKey } },
      { new: true }
    ).lean();

    return updated
      ? toRoastDTO(updated as RoastDocument & { createdAt?: Date })
      : toRoastDTO(candidate as RoastDocument & { createdAt?: Date });
  }
}

export const roastRepository = new RoastRepository();
