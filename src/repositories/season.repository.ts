import "server-only";
import { connectMongoose } from "@/lib/db/mongoose";
import {
  SeasonModel,
  type SeasonDocument,
  type SeasonStatus,
} from "@/models/season.model";

export interface SeasonDTO {
  id: string;
  slug: string;
  name: string;
  startsAt: string;
  endsAt: string;
  status: SeasonStatus;
}

function toSeasonDTO(doc: SeasonDocument): SeasonDTO {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    name: doc.name,
    startsAt: doc.startsAt.toISOString(),
    endsAt: doc.endsAt.toISOString(),
    status: doc.status,
  };
}

export class SeasonRepository {
  async getOrEnsureActiveSeason(): Promise<SeasonDTO> {
    await connectMongoose();
    const existing = await SeasonModel.findOne({ status: "active" })
      .sort({ startsAt: -1 })
      .lean();
    if (existing) {
      return toSeasonDTO(existing as SeasonDocument);
    }

    const now = new Date();
    const startsAt = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0)
    );
    const endsAt = new Date(startsAt.getTime() + 90 * 24 * 60 * 60 * 1000);
    const slug = `s1-inferno-${now.getUTCFullYear()}`;

    try {
      const created = await SeasonModel.create({
        slug,
        name: "Season 1: Inferno",
        startsAt,
        endsAt,
        status: "active",
      });
      return toSeasonDTO(created.toObject() as SeasonDocument);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === 11000
      ) {
        const concurrent = await SeasonModel.findOne({ slug }).lean();
        if (concurrent) {
          return toSeasonDTO(concurrent as SeasonDocument);
        }
      }
      throw error;
    }
  }

  async findBySlug(slug: string): Promise<SeasonDTO | null> {
    await connectMongoose();
    const doc = await SeasonModel.findOne({
      slug: slug.trim().toLowerCase(),
    }).lean();
    return doc ? toSeasonDTO(doc as SeasonDocument) : null;
  }

  async listSeasons(): Promise<SeasonDTO[]> {
    await connectMongoose();
    const docs = await SeasonModel.find({})
      .sort({ startsAt: -1 })
      .limit(12)
      .lean();
    return docs.map((doc) => toSeasonDTO(doc as SeasonDocument));
  }
}

export const seasonRepository = new SeasonRepository();
