import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { regenerateTextRoasts } from "@/services/roast.service";
import { regenerateRoastSchema } from "@/validators/roast";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = regenerateRoastSchema.parse(body);
    const generation = await regenerateTextRoasts(session.userId, input);
    return ok(generation, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
