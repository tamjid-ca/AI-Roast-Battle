"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={compact ? "" : "w-full"}
      onClick={() => signOut({ callbackUrl: "/" })}
    >
      <LogOut className="size-3.5" aria-hidden="true" />
      <span>Sign Out</span>
    </Button>
  );
}
