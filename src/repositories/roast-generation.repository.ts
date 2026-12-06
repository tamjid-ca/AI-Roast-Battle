import "server-only";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import type { RoastIntensity, RoastStyle } from "@/lib/scoring";
import {
  RoastGenerationModel,
  type RoastGenerationDocument,
} from "@/models/roast-generation.model";

export interface RoastCandidateDTO {
  candidateId: string;
  content: string;
  angle: string;
  selected: boolean;
}

export interface RoastGenerationDTO {
  id: string;
  userId: string;
  inputSummary: string;
  style: RoastStyle;
  intensity: RoastIntensity;
  modelUsed: string;
  candidates: RoastCandidateDTO[];
  selectedCandidateId: string | null;
  regeneratedFromId: string | null;
  regenerationCount: number;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
  createdAt: string;
}

function toGenerationDTO(
  doc: RoastGenerationDocument & { createdAt?: Date }
): RoastGenerationDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    inputSummary: doc.inputSummary,
    style: doc.style,
    intensity: doc.intensity,
    modelUsed: doc.modelUsed,
    candidates: (doc.candidates ?? []).map((c) => ({
      candidateId: c.candidateId,
      content: c.content,
      angle: c.angle,
      selected: c.selected,
    })),
    selectedCandidateId: doc.selectedCandidateId ?? null,
    regeneratedFromId: doc.regeneratedFromId
      ? doc.regeneratedFromId.toString()
      : null,
    regenerationCount: doc.regenerationCount ?? 0,
    tokenUsage: {
      promptTokens: doc.tokenUsage?.promptTokens ?? 0,
      completionTokens: doc.tokenUsage?.completionTokens ?? 0,
      totalTokens: doc.tokenUsage?.totalTokens ?? 0,
    },
    latencyMs: doc.latencyMs ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export class RoastGenerationRepository {
  async createGeneration(input: {
    userId: string;
    inputSummary: string;
    style: RoastStyle;
    intensity: RoastIntensity;
    modelUsed: string;
    roasts: Array<{ content: string; angle: string }>;
    regeneratedFromId?: string | null;
    regenerationCount?: number;
    tokenUsage: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
    latencyMs: number;
  }): Promise<RoastGenerationDTO> {
    await connectMongoose();

    const created = await RoastGenerationModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      targetType: "self_bio",
      inputSummary: input.inputSummary,
      style: input.style,
      intensity: input.intensity,
      modelUsed: input.modelUsed,
      candidates: input.roasts.map((item) => ({
        candidateId: crypto.randomUUID(),
        content: item.content,
        angle: item.angle,
        selected: false,
      })),
      regeneratedFromId: input.regeneratedFromId
        ? new mongoose.Types.ObjectId(input.regeneratedFromId)
        : null,
      regenerationCount: input.regenerationCount ?? 0,
      tokenUsage: input.tokenUsage,
      latencyMs: input.latencyMs,
      status: "completed",
    });

    return toGenerationDTO(
      created.toObject() as RoastGenerationDocument & { createdAt?: Date }
    );
  }

  async findByIdAndUser(
    generationId: string,
    userId: string
  ): Promise<RoastGenerationDTO | null> {
    if (
      !mongoose.isValidObjectId(generationId) ||
      !mongoose.isValidObjectId(userId)
    ) {
      return null;
    }
    await connectMongoose();
    const doc = await RoastGenerationModel.findOne({
      _id: generationId,
      userId,
    }).lean();
    return doc
      ? toGenerationDTO(doc as RoastGenerationDocument & { createdAt?: Date })
      : null;
  }

  async markCandidateSelected(
    generationId: string,
    userId: string,
    candidateId: string
  ): Promise<void> {
    if (
      !mongoose.isValidObjectId(generationId) ||
      !mongoose.isValidObjectId(userId)
    ) {
      return;
    }
    await connectMongoose();
    await RoastGenerationModel.updateOne(
      {
        _id: generationId,
        userId,
        "candidates.candidateId": candidateId,
      },
      {
        $set: {
          selectedCandidateId: candidateId,
          "candidates.$.selected": true,
        },
      }
    );
  }
}

export const roastGenerationRepository = new RoastGenerationRepository();
