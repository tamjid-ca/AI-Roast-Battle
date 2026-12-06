import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { respondToArenaRequestOutcome } from "@/services/arena.service";
import { arenaRevengeSchema } from "@/validators/social";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const input = arenaRevengeSchema.parse(body);
    const result = await respondToArenaRequestOutcome(
      session.userId,
      id,
      input
    );
    return ok(result, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
