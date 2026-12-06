import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { submitBattleBio } from "@/services/battle.service";
import { submitBattleBioSchema } from "@/validators/battle";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const input = submitBattleBioSchema.parse(body);
    const updated = await submitBattleBio(session.userId, id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
