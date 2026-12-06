import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { AppError } from "@/lib/api-response";
import { applyJwtUserClaims, authConfig } from "@/lib/auth.config";
import { getMongoClientPromise } from "@/lib/db/mongo-client";
import { profileRepository } from "@/repositories/profile.repository";
import { userRepository } from "@/repositories/user.repository";
import {
  ensureOAuthProfile,
  verifyUserCredentials,
} from "@/services/auth.service";
import { signInSchema } from "@/validators/auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: MongoDBAdapter(() => getMongoClientPromise()),
  providers: [
    ...authConfig.providers,
    Credentials({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;

        try {
          return await verifyUserCredentials(
            parsed.data.identifier,
            parsed.data.password
          );
        } catch (error) {
          if (error instanceof AppError && error.code === "RATE_LIMITED") {
            return null;
          }
          throw error;
        }
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (account?.provider && account.provider !== "credentials" && user.id) {
        const dbUser = await userRepository.findAuthStateById(user.id);
        if (dbUser && dbUser.status !== "active") {
          return false;
        }
        await ensureOAuthProfile({
          userId: user.id,
          email: user.email,
          name: user.name,
        });
      }
      return true;
    },
    async jwt({ token, user }) {
      const updatedToken = applyJwtUserClaims(token, user);

      if (updatedToken.id && !updatedToken.username) {
        const profile = await profileRepository.findByUserId(
          updatedToken.id as string
        );
        if (profile) {
          updatedToken.username = profile.username;
        }
      }
      return updatedToken;
    },
  },
});
