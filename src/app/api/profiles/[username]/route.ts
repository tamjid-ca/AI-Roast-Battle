import { AppError, handleApiError, ok } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getPublicProfile } from "@/services/profile.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const viewer = await getOptionalActiveSession();
    const result = await getPublicProfile(username, viewer?.userId);
    if (!result) {
      throw new AppError("PROFILE_NOT_FOUND", "User not found", 404);
    }
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
