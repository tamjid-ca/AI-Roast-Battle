import "server-only";
import mongoose from "mongoose";
import { AppError } from "@/lib/api-response";
import { destroyCloudinaryAsset } from "@/lib/cloudinary";
import { connectMongoose } from "@/lib/db/mongoose";
import { sanitizeUserText } from "@/lib/moderation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { CommentModel } from "@/models/comment.model";
import type { ReportStatus, ReportTargetType } from "@/models/report.model";
import { RoastRequestModel } from "@/models/roast-request.model";
import { RoastModel } from "@/models/roast.model";
import { commentRepository } from "@/repositories/comment.repository";
import {
  moderationRepository,
  type ReportDTO,
} from "@/repositories/moderation.repository";
import {
  profileRepository,
  type AuthorSummaryDTO,
} from "@/repositories/profile.repository";
import { roastRequestRepository } from "@/repositories/roast-request.repository";
import { roastRepository } from "@/repositories/roast.repository";
import { userRepository } from "@/repositories/user.repository";
import type {
  CreateReportInput,
  ResolveReportInput,
} from "@/validators/arena";

export interface EnrichedReportDTO extends ReportDTO {
  reporter: AuthorSummaryDTO | null;
  targetPreview: {
    summary: string;
    authorId: string | null;
    authorUsername: string | null;
    moderationStatus: string | null;
  };
}

async function inspectTarget(
  targetType: ReportTargetType,
  targetId: string
): Promise<{
  exists: boolean;
  ownerId: string | null;
  summary: string;
  moderationStatus: string | null;
  mediaPublicId: string | null;
}> {
  if (!mongoose.isValidObjectId(targetId)) {
    return {
      exists: false,
      ownerId: null,
      summary: "",
      moderationStatus: null,
      mediaPublicId: null,
    };
  }
  await connectMongoose();

  if (targetType === "roast") {
    const doc = await RoastModel.findById(targetId)
      .select("authorId content moderationStatus mediaAsset.publicId")
      .lean();
    if (!doc) {
      return {
        exists: false,
        ownerId: null,
        summary: "",
        moderationStatus: null,
        mediaPublicId: null,
      };
    }
    return {
      exists: true,
      ownerId: doc.authorId.toString(),
      summary: doc.content,
      moderationStatus: doc.moderationStatus,
      mediaPublicId: doc.mediaAsset?.publicId ?? null,
    };
  }

  if (targetType === "comment") {
    const doc = await CommentModel.findById(targetId)
      .select("authorId content moderationStatus")
      .lean();
    if (!doc) {
      return {
        exists: false,
        ownerId: null,
        summary: "",
        moderationStatus: null,
        mediaPublicId: null,
      };
    }
    return {
      exists: true,
      ownerId: doc.authorId.toString(),
      summary: doc.content,
      moderationStatus: doc.moderationStatus,
      mediaPublicId: null,
    };
  }

  if (targetType === "arena_request") {
    const doc = await RoastRequestModel.findById(targetId)
      .select("userId promptText moderationStatus")
      .lean();
    if (!doc) {
      return {
        exists: false,
        ownerId: null,
        summary: "",
        moderationStatus: null,
        mediaPublicId: null,
      };
    }
    return {
      exists: true,
      ownerId: doc.userId.toString(),
      summary: doc.promptText,
      moderationStatus: doc.moderationStatus,
      mediaPublicId: null,
    };
  }

  if (targetType === "user") {
    const userState = await userRepository.findAuthStateById(targetId);
    if (!userState) {
      return {
        exists: false,
        ownerId: null,
        summary: "",
        moderationStatus: null,
        mediaPublicId: null,
      };
    }
    const profile = await profileRepository.findByUserId(targetId);
    return {
      exists: true,
      ownerId: userState.id,
      summary: profile ? `@${profile.username}: ${profile.bio}` : userState.email,
      moderationStatus: userState.status,
      mediaPublicId: null,
    };
  }

  return {
    exists: false,
    ownerId: null,
    summary: "",
    moderationStatus: null,
    mediaPublicId: null,
  };
}

export async function blockTargetUser(
  blockerId: string,
  blockedId: string
): Promise<void> {
  if (blockerId === blockedId) {
    throw new AppError("INVALID_BLOCK", "You cannot block yourself", 400);
  }
  const target = await userRepository.findAuthStateById(blockedId);
  if (!target) {
    throw new AppError("USER_NOT_FOUND", "User not found", 404);
  }
  await moderationRepository.createBlock(blockerId, blockedId);
}

export async function unblockTargetUser(
  blockerId: string,
  blockedId: string
): Promise<void> {
  await moderationRepository.removeBlock(blockerId, blockedId);
}

export async function createContentReport(
  reporterId: string,
  input: CreateReportInput
): Promise<ReportDTO> {
  await consumeRateLimit({
    namespace: "reports:create",
    identifier: reporterId,
    limit: 15,
    windowSeconds: 3600,
  });

  const target = await inspectTarget(input.targetType, input.targetId);
  if (!target.exists) {
    throw new AppError("TARGET_NOT_FOUND", "Reported content not found", 404);
  }

  if (target.ownerId === reporterId) {
    throw new AppError(
      "SELF_REPORT_BLOCKED",
      "You cannot report your own account or content",
      400
    );
  }

  try {
    return await moderationRepository.createReport({
      reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: sanitizeUserText(input.details),
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      throw new AppError(
        "ALREADY_REPORTED",
        "You have already reported this item",
        409
      );
    }
    throw error;
  }
}

export async function listAdminReports(
  status: ReportStatus,
  limit = 25
): Promise<EnrichedReportDTO[]> {
  const reports = await moderationRepository.listReports(status, limit);

  const previews = await Promise.all(
    reports.map((report) => inspectTarget(report.targetType, report.targetId))
  );

  const userIds = [
    ...reports.map((r) => r.reporterId),
    ...previews
      .map((p) => p.ownerId)
      .filter((id): id is string => Boolean(id)),
  ];
  const authorMap = await profileRepository.findAuthorMapByUserIds(userIds);

  return reports.map((report, idx) => {
    const preview = previews[idx]!;
    const targetAuthor = preview.ownerId
      ? authorMap.get(preview.ownerId)
      : null;

    return {
      ...report,
      reporter: authorMap.get(report.reporterId) ?? null,
      targetPreview: {
        summary: preview.summary || "[Target removed or unavailable]",
        authorId: preview.ownerId,
        authorUsername: targetAuthor?.username ?? null,
        moderationStatus: preview.moderationStatus,
      },
    };
  });
}

export async function resolveAdminReport(
  reportId: string,
  reviewerId: string,
  input: ResolveReportInput
): Promise<ReportDTO> {
  const report = await moderationRepository.findReportById(reportId);
  if (!report) {
    throw new AppError("REPORT_NOT_FOUND", "Report not found", 404);
  }

  if (input.action === "dismiss") {
    const resolved = await moderationRepository.resolveReport({
      reportId,
      reviewerId,
      status: "resolved_dismissed",
      action: "dismiss",
      note: sanitizeUserText(input.resolutionNote),
    });
    if (!resolved) {
      throw new AppError("REPORT_NOT_FOUND", "Report not found", 404);
    }
    return resolved;
  }

  const target = await inspectTarget(report.targetType, report.targetId);

  if (
    input.action === "hide_content" ||
    input.action === "remove_content"
  ) {
    const nextStatus = input.action === "hide_content" ? "hidden" : "removed";

    if (report.targetType === "roast") {
      await roastRepository.setModerationStatus(report.targetId, nextStatus);
      if (input.action === "remove_content" && target.mediaPublicId) {
        await destroyCloudinaryAsset(target.mediaPublicId);
      }
    } else if (report.targetType === "comment") {
      await commentRepository.setModerationStatus(report.targetId, nextStatus);
    } else if (report.targetType === "arena_request") {
      await roastRequestRepository.setModerationStatus(
        report.targetId,
        nextStatus
      );
    } else if (report.targetType === "user" && target.ownerId) {
      await userRepository.setStatusById(target.ownerId, "suspended");
    }
  } else if (input.action === "suspend_user" && target.ownerId) {
    await userRepository.setStatusById(target.ownerId, "suspended");
  }

  const resolved = await moderationRepository.resolveReport({
    reportId,
    reviewerId,
    status: "resolved_action_taken",
    action: input.action,
    note: sanitizeUserText(input.resolutionNote),
  });

  if (!resolved) {
    throw new AppError("REPORT_NOT_FOUND", "Report not found", 404);
  }
  return resolved;
}
