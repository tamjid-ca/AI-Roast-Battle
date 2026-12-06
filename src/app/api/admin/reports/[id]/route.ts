import { handleApiError, ok } from "@/lib/api-response";
import { requireModeratorSession } from "@/lib/auth-guards";
import { resolveAdminReport } from "@/services/moderation.service";
import { resolveReportSchema } from "@/validators/arena";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const mod = await requireModeratorSession();
    const body: unknown = await request.json();
    const input = resolveReportSchema.parse(body);
    const resolved = await resolveAdminReport(id, mod.userId, input);
    return ok(resolved);
  } catch (error) {
    return handleApiError(error);
  }
}
