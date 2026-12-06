import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { signUserImageUpload } from "@/lib/cloudinary";
import { consumeRateLimit } from "@/lib/rate-limit";
import { uploadSignSchema } from "@/validators/profile";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = uploadSignSchema.parse(body);

    await consumeRateLimit({
      namespace:
        input.purpose === "selfie"
          ? "uploads:selfie-sign"
          : "uploads:avatar-sign",
      identifier: session.userId,
      limit: 20,
      windowSeconds: 3600,
    });

    const signed = signUserImageUpload(session.userId, input.purpose);
    return ok(signed);
  } catch (error) {
    return handleApiError(error);
  }
}
