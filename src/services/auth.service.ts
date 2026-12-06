import "server-only";
import bcrypt from "bcryptjs";
import { AppError } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { profileRepository } from "@/repositories/profile.repository";
import { userRepository } from "@/repositories/user.repository";
import type { RegisterInput } from "@/validators/auth";

const BCRYPT_ROUNDS = 12;

function sanitizeUsernameSeed(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^_+|_+$/g, "");
  return (cleaned.length >= 3 ? cleaned : `roaster_${cleaned || "user"}`).slice(
    0,
    18
  );
}

/** Register a credentials account and its 1:1 profile safely without transactions. */
export async function registerUser(input: RegisterInput) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = input.username.trim();
  const displayName = (input.displayName?.trim() || normalizedUsername).slice(
    0,
    40
  );

  const [existingUser, existingProfile] = await Promise.all([
    userRepository.findByEmailForAuth(normalizedEmail),
    profileRepository.findByUsername(normalizedUsername),
  ]);

  if (existingUser) {
    throw new AppError("EMAIL_TAKEN", "Email is already registered", 409);
  }
  if (existingProfile) {
    throw new AppError("USERNAME_TAKEN", "Username is already taken", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const createdUser = await userRepository.createCredentialsUser({
    email: normalizedEmail,
    name: displayName,
    passwordHash,
  });

  try {
    const profile = await profileRepository.createProfile({
      userId: createdUser.id,
      username: normalizedUsername,
      displayName,
    });
    return {
      user: createdUser,
      profile,
    };
  } catch (error) {
    // Compensating rollback for standalone MongoDB when a concurrent username race occurs.
    await userRepository.deleteById(createdUser.id);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      throw new AppError("USERNAME_TAKEN", "Username is already taken", 409);
    }
    throw error;
  }
}

/** Verify credentials by email or username and confirm active account status. */
export async function verifyUserCredentials(
  identifier: string,
  password: string
) {
  const trimmed = identifier.trim();
  if (!trimmed || !password) return null;

  await consumeRateLimit({
    namespace: "auth:login",
    identifier: trimmed.toLowerCase(),
    limit: 20,
    windowSeconds: 900,
  });

  let userRecord = null;
  let profile = null;

  if (trimmed.includes("@")) {
    userRecord = await userRepository.findByEmailForAuth(trimmed);
    if (userRecord) {
      profile = await profileRepository.findByUserId(userRecord.id);
    }
  } else {
    profile = await profileRepository.findByUsername(trimmed);
    if (profile) {
      userRecord = await userRepository.findByIdForAuth(profile.userId);
    }
  }

  if (
    !userRecord ||
    userRecord.status !== "active" ||
    !userRecord.passwordHash
  ) {
    return null;
  }

  const matches = await bcrypt.compare(password, userRecord.passwordHash);
  if (!matches) return null;

  return {
    id: userRecord.id,
    email: userRecord.email,
    name: profile?.displayName || userRecord.name || userRecord.email,
    role: userRecord.role,
    username: profile?.username ?? sanitizeUsernameSeed(userRecord.email),
  };
}

/** Ensure an OAuth user has a 1:1 Profile document on first sign-in. */
export async function ensureOAuthProfile(input: {
  userId: string;
  email?: string | null;
  name?: string | null;
}) {
  const existing = await profileRepository.findByUserId(input.userId);
  if (existing) return existing;

  const baseSeed = sanitizeUsernameSeed(
    input.email?.split("@")[0] ?? input.name ?? "roaster"
  );
  const displayName = (input.name?.trim() || baseSeed).slice(0, 40);

  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix =
      attempt === 0
        ? ""
        : `_${Math.floor(1000 + Math.random() * 9000)}`;
    const candidate = `${baseSeed.slice(0, 24 - suffix.length)}${suffix}`;
    try {
      return await profileRepository.createProfile({
        userId: input.userId,
        username: candidate,
        displayName,
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === 11000
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new AppError(
    "PROFILE_INIT_FAILED",
    "Could not allocate unique username",
    500
  );
}
