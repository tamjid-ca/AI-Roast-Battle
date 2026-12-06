import { handleApiError, ok } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { listFollowConnections } from "@/services/follow.service";
import { socialCursorQuerySchema } from "@/validators/social";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const query = socialCursorQuerySchema.parse({
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });
    const viewer = await getOptionalActiveSession();
    const page = await listFollowConnections({
      targetUserId: id,
      direction: "followers",
      query,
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
