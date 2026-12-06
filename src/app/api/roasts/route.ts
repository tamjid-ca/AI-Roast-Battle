import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { listMyRoasts, saveGeneratedRoast } from "@/services/roast.service";
import { saveRoastSchema } from "@/validators/roast";

export async function GET() {
  try {
    const session = await requireActiveSession();
    const roasts = await listMyRoasts(session.userId);
    return ok(roasts);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = saveRoastSchema.parse(body);
    const result = await saveGeneratedRoast(session.userId, input);
    return ok(result.roast, { alreadySaved: result.alreadySaved }, result.alreadySaved ? 200 : 201);
  } catch (error) {
    return handleApiError(error);
  }
}
