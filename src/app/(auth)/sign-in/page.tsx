import type { Metadata } from "next";
import { AuthPhaseShell } from "@/components/features/auth/auth-phase-shell";

export const metadata: Metadata = { title: "Sign In" };

export default function SignInPage() {
  return <AuthPhaseShell mode="sign-in" />;
}
