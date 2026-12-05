import type { Metadata } from "next";
import { AuthPhaseShell } from "@/components/features/auth/auth-phase-shell";

export const metadata: Metadata = { title: "Sign Up" };

export default function SignUpPage() {
  return <AuthPhaseShell mode="sign-up" />;
}
