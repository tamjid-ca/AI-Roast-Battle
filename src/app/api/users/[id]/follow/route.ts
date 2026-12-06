import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  followTargetUser,
  unfollowTargetUser,
} from "@/services/follow.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const result = await followTargetUser(session.userId, id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const result = await unfollowTargetUser(session.userId, id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
