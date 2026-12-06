import type { NextAuthConfig, User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import Google from "next-auth/providers/google";
import type { UserRole } from "@/models/user.model";

const optionalOAuthProviders =
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID,
          clientSecret: process.env.AUTH_GOOGLE_SECRET,
        }),
      ]
    : [];

/** Copy verified user identity fields onto the Auth.js JWT payload. */
export function applyJwtUserClaims(token: JWT, user?: User): JWT {
  if (user) {
    token.id = user.id;
    token.role = (user.role as UserRole | undefined) ?? "user";
    if (user.username) {
      token.username = user.username;
    }
  }
  return token;
}

/** Edge-safe Auth.js config (no Mongoose or MongoClient imports). */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  pages: {
    signIn: "/sign-in",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  providers: [...optionalOAuthProviders],
  callbacks: {
    jwt({ token, user }) {
      return applyJwtUserClaims(token, user);
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        session.user.role = (token.role as UserRole | undefined) ?? "user";
        session.user.username = (token.username as string | undefined) ?? "";
      }
      return session;
    },
  },
};
