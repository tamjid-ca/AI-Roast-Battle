import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { generateVisionRoasts } from "@/services/roast.service";
import { generateVisionRoastSchema } from "@/validators/roast";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = generateVisionRoastSchema.parse(body);
    const generation = await generateVisionRoasts(session.userId, input);
    return ok(generation, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
