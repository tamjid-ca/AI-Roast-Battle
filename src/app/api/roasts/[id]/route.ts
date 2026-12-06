import { handleApiError, ok } from "@/lib/api-response";
import {
  getOptionalActiveSession,
  requireActiveSession,
} from "@/lib/auth-guards";
import {
  deleteMyRoast,
  getRoastForViewer,
  updateMyRoastVisibility,
} from "@/services/roast.service";
import { updateRoastVisibilitySchema } from "@/validators/roast";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const viewer = await getOptionalActiveSession();
    const roast = await getRoastForViewer(id, viewer?.userId);
    return ok(roast);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = updateRoastVisibilitySchema.parse(body);
    const updated = await updateMyRoastVisibility(
      session.userId,
      id,
      input.visibility
    );
    return ok(updated);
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
    const result = await deleteMyRoast(session.userId, id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
