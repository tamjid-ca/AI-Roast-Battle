import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  PointLedgerModel,
  type PointLedgerReason,
  type PointSourceType,
} from "@/models/point-ledger.model";

export interface RecordPointLedgerInput {
  userId: string;
  seasonId: string | null;
  delta: number;
  reason: PointLedgerReason;
  sourceType: PointSourceType;
  sourceId: string;
  idempotencyKey: string;
}

export class PointLedgerRepository {
  async recordEntry(
    input: RecordPointLedgerInput
  ): Promise<{ inserted: boolean }> {
    await connectMongoose();
    try {
      await PointLedgerModel.create({
        userId: new mongoose.Types.ObjectId(input.userId),
        seasonId: input.seasonId
          ? new mongoose.Types.ObjectId(input.seasonId)
          : null,
        delta: input.delta,
        reason: input.reason,
        sourceType: input.sourceType,
        sourceId: new mongoose.Types.ObjectId(input.sourceId),
        idempotencyKey: input.idempotencyKey,
      });
      return { inserted: true };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === 11000
      ) {
        return { inserted: false };
      }
      throw error;
    }
  }
}

export const pointLedgerRepository = new PointLedgerRepository();
