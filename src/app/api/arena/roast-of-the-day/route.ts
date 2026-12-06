import { handleApiError, ok } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getDailyRoastOfTheDay } from "@/services/arena.service";

export async function GET() {
  try {
    const viewer = await getOptionalActiveSession();
    const roast = await getDailyRoastOfTheDay(viewer?.userId ?? null);
    return ok(roast);
  } catch (error) {
    return handleApiError(error);
  }
}
