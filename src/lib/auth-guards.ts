import "server-only";
import { AppError } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import type { UserRole } from "@/models/user.model";
import { userRepository } from "@/repositories/user.repository";

export interface ActiveSessionContext {
  userId: string;
  email: string;
  role: UserRole;
  username: string;
}

/**
 * Resolve the authenticated user and verify active DB status and role.
 * Never trusts stale JWT claims alone on protected operations.
 */
export async function requireActiveSession(): Promise<ActiveSessionContext> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  }

  const dbUser = await userRepository.findAuthStateById(userId);
  if (!dbUser || dbUser.status !== "active") {
    throw new AppError(
      "ACCOUNT_INACTIVE",
      "Your account is inactive or suspended",
      403
    );
  }

  return {
    userId: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    username: session.user.username ?? "",
  };
}

/** Resolve optional authenticated session without throwing when signed out. */
export async function getOptionalActiveSession(): Promise<ActiveSessionContext | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const dbUser = await userRepository.findAuthStateById(userId);
  if (!dbUser || dbUser.status !== "active") return null;

  return {
    userId: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    username: session.user.username ?? "",
  };
}

/** Require moderator or admin role verified against MongoDB. */
export async function requireModeratorSession(): Promise<ActiveSessionContext> {
  const ctx = await requireActiveSession();
  if (ctx.role !== "moderator" && ctx.role !== "admin") {
    throw new AppError("FORBIDDEN", "Moderator permissions required", 403);
  }
  return ctx;
}
