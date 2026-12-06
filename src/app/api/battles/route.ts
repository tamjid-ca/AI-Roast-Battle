import { handleApiError, ok } from "@/lib/api-response";
import {
  getOptionalActiveSession,
  requireActiveSession,
} from "@/lib/auth-guards";
import { createBattle, listBattles } from "@/services/battle.service";
import { battleListQuerySchema, createBattleSchema } from "@/validators/battle";

export async function GET(request: Request) {
  try {
    const session = await getOptionalActiveSession();
    const { searchParams } = new URL(request.url);
    const query = battleListQuerySchema.parse({
      status: searchParams.get("status") ?? undefined,
      mode: searchParams.get("mode") ?? undefined,
      scope: searchParams.get("scope") ?? undefined,
      inviteCode: searchParams.get("inviteCode") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const result = await listBattles(query, session?.userId ?? null);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = createBattleSchema.parse(body);
    const created = await createBattle(session.userId, input);
    return ok(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
