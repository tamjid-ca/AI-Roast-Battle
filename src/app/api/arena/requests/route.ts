import { handleApiError, ok } from "@/lib/api-response";
import {
  getOptionalActiveSession,
  requireActiveSession,
} from "@/lib/auth-guards";
import {
  createArenaRequest,
  getArenaRequestsFeed,
} from "@/services/arena.service";
import {
  arenaFeedQuerySchema,
  createArenaRequestSchema,
} from "@/validators/arena";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = arenaFeedQuerySchema.parse({
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const viewer = await getOptionalActiveSession();
    const page = await getArenaRequestsFeed({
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

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = createArenaRequestSchema.parse(body);
    const created = await createArenaRequest(session.userId, input);
    return ok(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
