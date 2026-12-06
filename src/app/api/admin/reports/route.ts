import { handleApiError, ok } from "@/lib/api-response";
import { requireModeratorSession } from "@/lib/auth-guards";
import { listAdminReports } from "@/services/moderation.service";
import { adminReportQuerySchema } from "@/validators/arena";

export async function GET(request: Request) {
  try {
    await requireModeratorSession();
    const { searchParams } = new URL(request.url);
    const query = adminReportQuerySchema.parse({
      status: searchParams.get("status") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });
    const reports = await listAdminReports(query.status, query.limit);
    return ok(reports);
  } catch (error) {
    return handleApiError(error);
  }
}
