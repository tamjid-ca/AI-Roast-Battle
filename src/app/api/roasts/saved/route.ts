import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { listMySavedRoasts } from "@/services/saved-roast.service";
import { socialCursorQuerySchema } from "@/validators/social";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession();
    const { searchParams } = new URL(request.url);
    const query = socialCursorQuerySchema.parse({
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const page = await listMySavedRoasts(session.userId, query);
    return ok(page.items, {
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
