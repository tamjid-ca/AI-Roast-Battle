import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { respondToBattle } from "@/services/battle.service";
import { respondBattleSchema } from "@/validators/battle";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const input = respondBattleSchema.parse(body);
    const updated = await respondToBattle(session.userId, id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
