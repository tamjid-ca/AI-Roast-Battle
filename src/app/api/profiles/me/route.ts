import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { getMyProfile, updateMyProfile } from "@/services/profile.service";
import { updateProfileSchema } from "@/validators/profile";

export async function GET() {
  try {
    const session = await requireActiveSession();
    const profile = await getMyProfile(session.userId);
    return ok(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = updateProfileSchema.parse(body);
    const updated = await updateMyProfile(session.userId, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
