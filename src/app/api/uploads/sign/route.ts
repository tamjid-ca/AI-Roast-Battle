import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { signUserAvatarUpload } from "@/lib/cloudinary";
import { consumeRateLimit } from "@/lib/rate-limit";
import { avatarUploadSignSchema } from "@/validators/profile";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    await consumeRateLimit({
      namespace: "uploads:avatar-sign",
      identifier: session.userId,
      limit: 20,
      windowSeconds: 3600,
    });

    const body: unknown = await request.json();
    avatarUploadSignSchema.parse(body);

    const signed = signUserAvatarUpload(session.userId);
    return ok(signed);
  } catch (error) {
    return handleApiError(error);
  }
}
