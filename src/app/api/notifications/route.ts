import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  listMyNotifications,
  markMyNotificationsRead,
} from "@/services/notification.service";
import {
  markNotificationsReadSchema,
  notificationsQuerySchema,
} from "@/validators/social";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession();
    const { searchParams } = new URL(request.url);
    const query = notificationsQuerySchema.parse({
      filter: searchParams.get("filter") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const result = await listMyNotifications(session.userId, query);
    return ok(result.items, {
      unreadCount: result.unreadCount,
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = markNotificationsReadSchema.parse(body);
    const result = await markMyNotificationsRead(session.userId, input);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
