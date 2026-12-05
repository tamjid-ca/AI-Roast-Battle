import { handleApiError, ok } from "@/lib/api-response";
import { consumeRateLimit, getRequestIp } from "@/lib/rate-limit";
import { registerUser } from "@/services/auth.service";
import { registerSchema } from "@/validators/auth";

export async function POST(request: Request) {
  try {
    const ip = getRequestIp(request.headers);
    await consumeRateLimit({
      namespace: "auth:register",
      identifier: ip,
      limit: 10,
      windowSeconds: 900,
    });

    const body: unknown = await request.json();
    const input = registerSchema.parse(body);
    const result = await registerUser(input);

    return ok(
      {
        user: {
          id: result.user.id,
          email: result.user.email,
          role: result.user.role,
        },
        profile: {
          username: result.profile.username,
          displayName: result.profile.displayName,
        },
      },
      undefined,
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
