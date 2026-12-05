import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/features/auth/auth-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Sign Up" };

export default function SignUpPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[480px] w-full max-w-md rounded-xl" />}>
      <AuthForm mode="sign-up" />
    </Suspense>
  );
}
