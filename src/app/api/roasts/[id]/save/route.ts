import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  saveTargetRoast,
  unsaveTargetRoast,
} from "@/services/saved-roast.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const result = await saveTargetRoast(session.userId, id);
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
    const result = await unsaveTargetRoast(session.userId, id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
