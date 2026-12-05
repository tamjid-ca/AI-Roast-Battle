import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { removeMyAvatar, updateMyAvatar } from "@/services/profile.service";
import { updateAvatarSchema } from "@/validators/profile";

export async function PUT(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = updateAvatarSchema.parse(body);
    const updated = await updateMyAvatar(session.userId, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  try {
    const session = await requireActiveSession();
    const updated = await removeMyAvatar(session.userId);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
