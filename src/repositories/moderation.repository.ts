import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  ReportModel,
  type ModerationAction,
  type ReportDocument,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
} from "@/models/report.model";
import { UserBlockModel } from "@/models/user-block.model";

export interface ReportDTO {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  reviewedBy: string | null;
  resolutionAction: ModerationAction;
  resolutionNote: string;
  reviewedAt: string | null;
  createdAt: string;
}

function toReportDTO(doc: ReportDocument & { createdAt?: Date }): ReportDTO {
  return {
    id: doc._id.toString(),
    reporterId: doc.reporterId.toString(),
    targetType: doc.targetType,
    targetId: doc.targetId.toString(),
    reason: doc.reason,
    details: doc.details ?? "",
    status: doc.status,
    reviewedBy: doc.reviewedBy ? doc.reviewedBy.toString() : null,
    resolutionAction: doc.resolutionAction,
    resolutionNote: doc.resolutionNote ?? "",
    reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class ModerationRepository {
  async createBlock(blockerId: string, blockedId: string): Promise<void> {
    await connectMongoose();
    await UserBlockModel.updateOne(
      {
        blockerId: new mongoose.Types.ObjectId(blockerId),
        blockedId: new mongoose.Types.ObjectId(blockedId),
      },
      {
        $setOnInsert: {
          blockerId: new mongoose.Types.ObjectId(blockerId),
          blockedId: new mongoose.Types.ObjectId(blockedId),
        },
      },
      { upsert: true }
    );
  }

  async removeBlock(blockerId: string, blockedId: string): Promise<void> {
    if (
      !mongoose.isValidObjectId(blockerId) ||
      !mongoose.isValidObjectId(blockedId)
    ) {
      return;
    }
    await connectMongoose();
    await UserBlockModel.deleteOne({ blockerId, blockedId });
  }

  async getMutualBlockedUserIds(viewerId?: string | null): Promise<string[]> {
    if (!viewerId || !mongoose.isValidObjectId(viewerId)) return [];
    await connectMongoose();
    const docs = await UserBlockModel.find({
      $or: [{ blockerId: viewerId }, { blockedId: viewerId }],
    })
      .select("blockerId blockedId")
      .lean();

    const blocked = new Set<string>();
    for (const doc of docs) {
      const b1 = doc.blockerId.toString();
      const b2 = doc.blockedId.toString();
      if (b1 === viewerId) blocked.add(b2);
      if (b2 === viewerId) blocked.add(b1);
    }
    return Array.from(blocked);
  }

  async isBlockedPair(userA: string, userB: string): Promise<boolean> {
    if (
      !mongoose.isValidObjectId(userA) ||
      !mongoose.isValidObjectId(userB)
    ) {
      return false;
    }
    await connectMongoose();
    const found = await UserBlockModel.exists({
      $or: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    });
    return Boolean(found);
  }

  async createReport(input: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details: string;
  }): Promise<ReportDTO> {
    await connectMongoose();
    const created = await ReportModel.create({
      reporterId: new mongoose.Types.ObjectId(input.reporterId),
      targetType: input.targetType,
      targetId: new mongoose.Types.ObjectId(input.targetId),
      reason: input.reason,
      details: input.details,
      status: "pending",
    });

    return toReportDTO(
      created.toObject() as ReportDocument & { createdAt?: Date }
    );
  }

  async findReportById(reportId: string): Promise<ReportDTO | null> {
    if (!mongoose.isValidObjectId(reportId)) return null;
    await connectMongoose();
    const doc = await ReportModel.findById(reportId).lean();
    return doc
      ? toReportDTO(doc as ReportDocument & { createdAt?: Date })
      : null;
  }

  async listReports(
    status: ReportStatus,
    limit = 25
  ): Promise<ReportDTO[]> {
    await connectMongoose();
    const docs = await ReportModel.find({ status })
      .sort({ createdAt: status === "pending" ? 1 : -1 })
      .limit(Math.min(50, Math.max(1, limit)))
      .lean();
    return docs.map((doc) =>
      toReportDTO(doc as ReportDocument & { createdAt?: Date })
    );
  }

  async resolveReport(input: {
    reportId: string;
    reviewerId: string;
    status: "resolved_action_taken" | "resolved_dismissed";
    action: ModerationAction;
    note: string;
  }): Promise<ReportDTO | null> {
    if (!mongoose.isValidObjectId(input.reportId)) return null;
    await connectMongoose();
    const updated = await ReportModel.findByIdAndUpdate(
      input.reportId,
      {
        $set: {
          status: input.status,
          reviewedBy: new mongoose.Types.ObjectId(input.reviewerId),
          resolutionAction: input.action,
          resolutionNote: input.note,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    ).lean();
    return updated
      ? toReportDTO(updated as ReportDocument & { createdAt?: Date })
      : null;
  }
}

export const moderationRepository = new ModerationRepository();
