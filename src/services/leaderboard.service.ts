import "server-only";
import { AppError } from "@/lib/api-response";
import {
  leaderboardRepository,
  type LeaderboardEntryDTO,
} from "@/repositories/leaderboard.repository";
import { seasonRepository, type SeasonDTO } from "@/repositories/season.repository";
import type { LeaderboardQuery } from "@/validators/voting";

export interface LeaderboardPageDTO {
  scope: "all_time" | "season";
  activeSeason: SeasonDTO;
  selectedSeason: SeasonDTO;
  seasons: SeasonDTO[];
  entries: LeaderboardEntryDTO[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getLeaderboard(
  query: LeaderboardQuery
): Promise<LeaderboardPageDTO> {
  const activeSeason = await seasonRepository.getOrEnsureActiveSeason();
  const seasons = await seasonRepository.listSeasons();

  let selectedSeason = activeSeason;
  if (query.scope === "season" && query.seasonSlug) {
    const found = await seasonRepository.findBySlug(query.seasonSlug);
    if (!found) {
      throw new AppError("SEASON_NOT_FOUND", "Season not found", 404);
    }
    selectedSeason = found;
  }

  let data: { entries: LeaderboardEntryDTO[]; total: number };
  if (query.scope === "all_time") {
    data = await leaderboardRepository.aggregateAllTime({
      page: query.page,
      limit: query.limit,
    });
  } else if (selectedSeason.status === "completed") {
    const archived = await leaderboardRepository.findSnapshots({
      scope: "season",
      seasonId: selectedSeason.id,
      snapshotKey: "final",
      page: query.page,
      limit: query.limit,
    });
    data =
      archived.total > 0
        ? archived
        : await leaderboardRepository.aggregateSeasonFromLedger({
            seasonId: selectedSeason.id,
            page: query.page,
            limit: query.limit,
          });
  } else {
    data = await leaderboardRepository.aggregateSeasonFromLedger({
      seasonId: selectedSeason.id,
      page: query.page,
      limit: query.limit,
    });
  }

  const totalPages = Math.max(1, Math.ceil(data.total / query.limit));

  return {
    scope: query.scope,
    activeSeason,
    selectedSeason,
    seasons,
    entries: data.entries,
    total: data.total,
    page: query.page,
    limit: query.limit,
    totalPages,
  };
}

/** Persist a point-in-time snapshot of top leaderboard entries (e.g., on season close). */
export async function saveSeasonSnapshot(
  seasonId: string,
  snapshotKey = "final"
): Promise<number> {
  const data = await leaderboardRepository.aggregateSeasonFromLedger({
    seasonId,
    page: 1,
    limit: 50,
  });

  await leaderboardRepository.saveSnapshots({
    scope: "season",
    seasonId,
    snapshotKey,
    entries: data.entries,
  });

  return data.entries.length;
}
