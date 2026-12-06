import { handleApiError, ok } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getArenaRequestDetail } from "@/services/arena.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const viewer = await getOptionalActiveSession();
    const detail = await getArenaRequestDetail(id, viewer?.userId);
    return ok(detail);
  } catch (error) {
    return handleApiError(error);
  }
}
