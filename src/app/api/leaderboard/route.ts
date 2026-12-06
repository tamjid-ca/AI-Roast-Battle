import { handleApiError, ok } from "@/lib/api-response";
import { getLeaderboard } from "@/services/leaderboard.service";
import { leaderboardQuerySchema } from "@/validators/voting";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = leaderboardQuerySchema.parse({
      scope: searchParams.get("scope") ?? undefined,
      seasonSlug: searchParams.get("seasonSlug") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });
    const leaderboard = await getLeaderboard(query);
    return ok(leaderboard);
  } catch (error) {
    return handleApiError(error);
  }
}
