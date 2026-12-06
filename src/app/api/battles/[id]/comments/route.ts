import { handleApiError, ok } from "@/lib/api-response";
import {
  getOptionalActiveSession,
  requireActiveSession,
} from "@/lib/auth-guards";
import {
  addCommentToBattle,
  listCommentsForBattle,
} from "@/services/comment.service";
import { arenaFeedQuerySchema, createCommentSchema } from "@/validators/arena";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const query = arenaFeedQuerySchema.parse({
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const viewer = await getOptionalActiveSession();
    const page = await listCommentsForBattle({
      battleId: id,
      cursor: query.cursor,
      limit: query.limit,
      viewerUserId: viewer?.userId ?? null,
    });

    return ok(page.items, {
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const input = createCommentSchema.parse(body);

    const created = await addCommentToBattle({
      battleId: id,
      authorId: session.userId,
      data: input,
    });

    return ok(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
