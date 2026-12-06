import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { createContentReport } from "@/services/moderation.service";
import { createReportSchema } from "@/validators/arena";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = createReportSchema.parse(body);
    const created = await createContentReport(session.userId, input);
    return ok(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
