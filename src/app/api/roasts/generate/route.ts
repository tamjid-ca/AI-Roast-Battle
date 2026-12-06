import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { generateTextRoasts } from "@/services/roast.service";
import { generateRoastSchema } from "@/validators/roast";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = generateRoastSchema.parse(body);
    const generation = await generateTextRoasts(session.userId, input);
    return ok(generation, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
