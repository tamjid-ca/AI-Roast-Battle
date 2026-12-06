import { handleApiError, ok } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getArenaFeed } from "@/services/arena.service";
import { arenaFeedQuerySchema } from "@/validators/arena";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = arenaFeedQuerySchema.parse({
      sort: searchParams.get("sort") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const viewer = await getOptionalActiveSession();
    const page = await getArenaFeed({
      sort: query.sort,
      cursor: query.cursor,
      limit: query.limit,
      viewerUserId: viewer?.userId,
    });

    return ok(page.items, {
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
