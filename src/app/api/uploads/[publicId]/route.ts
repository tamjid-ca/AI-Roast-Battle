import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { deleteOwnedUploadedAsset } from "@/services/roast.service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ publicId: string }> }
) {
  try {
    const session = await requireActiveSession();
    const { publicId } = await context.params;
    const result = await deleteOwnedUploadedAsset(session.userId, publicId);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
