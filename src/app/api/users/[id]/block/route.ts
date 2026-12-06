import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  blockTargetUser,
  unblockTargetUser,
} from "@/services/moderation.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await requireActiveSession();
    await blockTargetUser(session.userId, id);
    return ok({ blocked: true, userId: id });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await requireActiveSession();
    await unblockTargetUser(session.userId, id);
    return ok({ blocked: false, userId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
