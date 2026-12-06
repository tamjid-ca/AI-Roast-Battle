import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { submitArenaRoast } from "@/services/arena.service";
import { submitArenaRoastSchema } from "@/validators/arena";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = submitArenaRoastSchema.parse(body);
    const created = await submitArenaRoast(session.userId, id, input);
    return ok(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
