import { handleApiError, ok } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getBattleDetail } from "@/services/battle.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getOptionalActiveSession();
    const { searchParams } = new URL(request.url);
    const inviteCode = searchParams.get("inviteCode") ?? undefined;
    const battle = await getBattleDetail(id, session?.userId ?? null, inviteCode);
    return ok(battle);
  } catch (error) {
    return handleApiError(error);
  }
}
