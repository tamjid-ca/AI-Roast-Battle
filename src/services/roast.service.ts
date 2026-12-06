import "server-only";
import { AppError } from "@/lib/api-response";
import {
  generateRoastBatchFromOpenRouter,
  generateVisionRoastBatchFromOpenRouter,
} from "@/lib/ai/openrouter";
import {
  assertDeletableUserAsset,
  assertOwnedSelfieAsset,
  destroyCloudinaryAsset,
} from "@/lib/cloudinary";
import { assertSafeText } from "@/lib/moderation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { profileRepository } from "@/repositories/profile.repository";
import {
  roastGenerationRepository,
  type MediaAssetDTO,
  type RoastGenerationDTO,
} from "@/repositories/roast-generation.repository";
import { roastRepository, type RoastDTO } from "@/repositories/roast.repository";
import type {
  GenerateRoastInput,
  GenerateVisionRoastInput,
  RegenerateRoastInput,
  SaveRoastInput,
} from "@/validators/roast";

const MAX_REGENERATIONS_PER_CHAIN = 5;

export async function generateTextRoasts(
  userId: string,
  input: GenerateRoastInput
): Promise<RoastGenerationDTO> {
  const sanitizedBio = assertSafeText(input.bioOrPrompt, "user_input");

  await consumeRateLimit({
    namespace: "ai:roast-generate",
    identifier: userId,
    limit: 15,
    windowSeconds: 3600,
  });

  const aiResult = await generateRoastBatchFromOpenRouter({
    sanitizedBio,
    style: input.style,
    intensity: input.intensity,
    count: input.count,
  });

  return roastGenerationRepository.createGeneration({
    userId,
    inputSummary: sanitizedBio,
    style: input.style,
    intensity: input.intensity,
    modelUsed: aiResult.modelUsed,
    roasts: aiResult.roasts,
    tokenUsage: aiResult.tokenUsage,
    latencyMs: aiResult.latencyMs,
  });
}

/** Generate 3-5 roasts from a consented Cloudinary selfie upload via OpenRouter vision. */
export async function generateVisionRoasts(
  userId: string,
  input: GenerateVisionRoastInput
): Promise<RoastGenerationDTO> {
  if (!input.consentConfirmed) {
    throw new AppError(
      "CONSENT_REQUIRED",
      "Explicit consent is required before generating selfie vision roasts",
      400
    );
  }

  assertOwnedSelfieAsset({
    userId,
    publicId: input.publicId,
    secureUrl: input.secureUrl,
  });

  const sanitizedCaption =
    input.captionOrContext.trim().length > 0
      ? assertSafeText(input.captionOrContext, "user_input")
      : "";

  await consumeRateLimit({
    namespace: "ai:vision-generate",
    identifier: userId,
    limit: 10,
    windowSeconds: 3600,
  });

  const aiResult = await generateVisionRoastBatchFromOpenRouter({
    imageUrl: input.secureUrl,
    sanitizedCaption,
    style: input.style,
    intensity: input.intensity,
    count: input.count,
  });

  let storedMediaAsset: MediaAssetDTO | null = null;
  if (input.retainImage) {
    const retentionExpiresAt = new Date(
      Date.now() + input.retentionDays * 86_400_000
    ).toISOString();
    storedMediaAsset = {
      publicId: input.publicId,
      secureUrl: input.secureUrl,
      consentConfirmed: true,
      retentionExpiresAt,
    };
  } else {
    // User opted for immediate post-generation cleanup: purge Cloudinary file now.
    await destroyCloudinaryAsset(input.publicId);
  }

  return roastGenerationRepository.createGeneration({
    userId,
    targetType: "selfie",
    inputSummary:
      sanitizedCaption.length > 0
        ? sanitizedCaption
        : "Selfie visual vibe-check roast",
    mediaAsset: storedMediaAsset,
    style: input.style,
    intensity: input.intensity,
    modelUsed: aiResult.modelUsed,
    roasts: aiResult.roasts,
    tokenUsage: aiResult.tokenUsage,
    latencyMs: aiResult.latencyMs,
  });
}

export async function regenerateTextRoasts(
  userId: string,
  input: RegenerateRoastInput
): Promise<RoastGenerationDTO> {
  const prior = await roastGenerationRepository.findByIdAndUser(
    input.generationId,
    userId
  );

  if (!prior) {
    throw new AppError(
      "GENERATION_NOT_FOUND",
      "Roast generation batch not found",
      404
    );
  }

  if (prior.regenerationCount >= MAX_REGENERATIONS_PER_CHAIN) {
    throw new AppError(
      "REGENERATION_LIMIT_REACHED",
      "Maximum regenerations reached for this prompt. Start a fresh prompt to generate more.",
      400
    );
  }

  await consumeRateLimit({
    namespace:
      prior.targetType === "selfie"
        ? "ai:vision-generate"
        : "ai:roast-generate",
    identifier: userId,
    limit: prior.targetType === "selfie" ? 10 : 15,
    windowSeconds: 3600,
  });

  const style = input.style ?? prior.style;
  const intensity = input.intensity ?? prior.intensity;
  const nextCount = prior.regenerationCount + 1;

  if (prior.targetType === "selfie") {
    if (!prior.mediaAsset?.secureUrl) {
      throw new AppError(
        "ASSET_PURGED",
        "The uploaded selfie was deleted or auto-purged; upload a photo again to regenerate.",
        400
      );
    }

    const sanitizedCaption =
      prior.inputSummary === "Selfie visual vibe-check roast"
        ? ""
        : prior.inputSummary;

    const aiResult = await generateVisionRoastBatchFromOpenRouter({
      imageUrl: prior.mediaAsset.secureUrl,
      sanitizedCaption,
      style,
      intensity,
      count: input.count,
      previousRoasts: prior.candidates.map((c) => c.content),
      regenerationCount: nextCount,
    });

    return roastGenerationRepository.createGeneration({
      userId,
      targetType: "selfie",
      inputSummary: prior.inputSummary,
      mediaAsset: prior.mediaAsset,
      style,
      intensity,
      modelUsed: aiResult.modelUsed,
      roasts: aiResult.roasts,
      regeneratedFromId: prior.id,
      regenerationCount: nextCount,
      tokenUsage: aiResult.tokenUsage,
      latencyMs: aiResult.latencyMs,
    });
  }

  const aiResult = await generateRoastBatchFromOpenRouter({
    sanitizedBio: prior.inputSummary,
    style,
    intensity,
    count: input.count,
    previousRoasts: prior.candidates.map((c) => c.content),
    regenerationCount: nextCount,
  });

  return roastGenerationRepository.createGeneration({
    userId,
    targetType: "self_bio",
    inputSummary: prior.inputSummary,
    style,
    intensity,
    modelUsed: aiResult.modelUsed,
    roasts: aiResult.roasts,
    regeneratedFromId: prior.id,
    regenerationCount: nextCount,
    tokenUsage: aiResult.tokenUsage,
    latencyMs: aiResult.latencyMs,
  });
}

export async function saveGeneratedRoast(
  userId: string,
  input: SaveRoastInput
): Promise<{ roast: RoastDTO; alreadySaved: boolean }> {
  const generation = await roastGenerationRepository.findByIdAndUser(
    input.generationId,
    userId
  );

  if (!generation) {
    throw new AppError(
      "GENERATION_NOT_FOUND",
      "Roast generation batch not found",
      404
    );
  }

  const candidate = generation.candidates.find(
    (c) => c.candidateId === input.candidateId
  );
  if (!candidate) {
    throw new AppError(
      "CANDIDATE_NOT_FOUND",
      "Selected roast option was not found in this batch",
      404
    );
  }

  const safeContent = assertSafeText(candidate.content, "ai_output");

  const existing = await roastRepository.findByAuthorGenerationCandidate(
    userId,
    generation.id,
    candidate.candidateId
  );

  if (existing) {
    if (existing.visibility !== input.visibility) {
      const updated = await roastRepository.updateVisibilityOwned(
        existing.id,
        userId,
        input.visibility
      );
      return { roast: updated ?? existing, alreadySaved: true };
    }
    return { roast: existing, alreadySaved: true };
  }

  try {
    const created = await roastRepository.createFromGeneration({
      authorId: userId,
      roastType: generation.targetType === "selfie" ? "selfie_roast" : "ai_solo",
      generationId: generation.id,
      candidateId: candidate.candidateId,
      content: safeContent,
      angle: candidate.angle,
      style: generation.style,
      intensity: generation.intensity,
      visibility: input.visibility,
      mediaAsset: generation.mediaAsset ?? null,
    });

    await Promise.all([
      roastGenerationRepository.markCandidateSelected(
        generation.id,
        userId,
        candidate.candidateId
      ),
      profileRepository.recordCreatedRoast(userId, input.visibility),
    ]);

    return { roast: created, alreadySaved: false };
  } catch (error) {
    // Handle concurrent double-save on unique partial index cleanly
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      const concurrent = await roastRepository.findByAuthorGenerationCandidate(
        userId,
        generation.id,
        candidate.candidateId
      );
      if (concurrent) {
        return { roast: concurrent, alreadySaved: true };
      }
    }
    throw error;
  }
}

export async function listMyRoasts(userId: string): Promise<RoastDTO[]> {
  return roastRepository.listByAuthor(userId, 24);
}

export async function getRoastForViewer(
  roastId: string,
  viewerUserId?: string | null
): Promise<RoastDTO> {
  const roast = await roastRepository.findActiveById(roastId);
  if (!roast) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }
  if (roast.visibility === "private" && roast.authorId !== viewerUserId) {
    throw new AppError("FORBIDDEN", "This roast is private", 403);
  }
  return roast;
}

export async function updateMyRoastVisibility(
  userId: string,
  roastId: string,
  visibility: "public" | "private"
): Promise<RoastDTO> {
  const updated = await roastRepository.updateVisibilityOwned(
    roastId,
    userId,
    visibility
  );
  if (!updated) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }
  return updated;
}

export async function deleteMyRoast(userId: string, roastId: string) {
  const { deleted, mediaPublicId } = await roastRepository.softDeleteOwned(
    roastId,
    userId
  );
  if (!deleted) {
    throw new AppError("ROAST_NOT_FOUND", "Roast not found", 404);
  }
  if (mediaPublicId) {
    await Promise.all([
      destroyCloudinaryAsset(mediaPublicId),
      roastGenerationRepository.clearMediaAssetByPublicId(
        userId,
        mediaPublicId
      ),
    ]);
  }
  return { deleted: true };
}

/** Delete a user-owned Cloudinary image asset and detach stored mediaAsset references. */
export async function deleteOwnedUploadedAsset(
  userId: string,
  rawPublicId: string
): Promise<{ deleted: true; publicId: string }> {
  const publicId = assertDeletableUserAsset(userId, rawPublicId);
  await Promise.all([
    destroyCloudinaryAsset(publicId),
    roastGenerationRepository.clearMediaAssetByPublicId(userId, publicId),
    roastRepository.clearMediaAssetByPublicId(userId, publicId),
  ]);
  return { deleted: true, publicId };
}
