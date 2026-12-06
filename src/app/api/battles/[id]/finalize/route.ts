import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { finalizeBattle } from "@/services/battle.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const finalized = await finalizeBattle(id, session.userId);
    return ok(finalized);
  } catch (error) {
    return handleApiError(error);
  }
}
