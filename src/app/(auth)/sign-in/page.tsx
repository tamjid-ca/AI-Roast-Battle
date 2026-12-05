import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/features/auth/auth-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Sign In" };

export default function SignInPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[420px] w-full max-w-md rounded-xl" />}>
      <AuthForm mode="sign-in" />
    </Suspense>
  );
}
