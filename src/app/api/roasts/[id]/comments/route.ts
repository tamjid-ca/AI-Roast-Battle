import { handleApiError, ok } from "@/lib/api-response";
import {
  getOptionalActiveSession,
  requireActiveSession,
} from "@/lib/auth-guards";
import {
  addCommentToRoast,
  listCommentsForRoast,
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
    const page = await listCommentsForRoast({
      roastId: id,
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

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const data = createCommentSchema.parse(body);
    const created = await addCommentToRoast({
      roastId: id,
      authorId: session.userId,
      data,
    });
    return ok(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
