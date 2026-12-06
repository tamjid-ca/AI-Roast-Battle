import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import {
  MODERATION_ACTIONS,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  type ModerationAction,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
} from "@/lib/constants";

export {
  MODERATION_ACTIONS,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  type ModerationAction,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
};

const reportSchema = new Schema(
  {
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: REPORT_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    reason: {
      type: String,
      enum: REPORT_REASONS,
      required: true,
    },
    details: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "pending",
      required: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolutionAction: {
      type: String,
      enum: MODERATION_ACTIONS,
      default: "none",
      required: true,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "reports",
    timestamps: true,
  }
);

reportSchema.index(
  { reporterId: 1, targetType: 1, targetId: 1 },
  { unique: true }
);
reportSchema.index({ status: 1, createdAt: 1 });

export type ReportDocument = InferSchemaType<typeof reportSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ReportModel: Model<ReportDocument> =
  (mongoose.models.Report as Model<ReportDocument> | undefined) ??
  mongoose.model<ReportDocument>("Report", reportSchema);
