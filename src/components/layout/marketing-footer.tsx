import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";

/** Minimal dark-mode footer with core navigation and safety notice. */
export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-sidebar">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-2">
          <BrandMark href="/" />
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-orange-400" aria-hidden="true" />
            Playful comedic roasting with strict anti-harassment guardrails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm text-muted-foreground">
          <Link href="/arena" className="hover:text-foreground">
            Arena
          </Link>
          <Link href="/generate" className="hover:text-foreground">
            AI Generator
          </Link>
          <Link href="/battles" className="hover:text-foreground">
            Battles
          </Link>
          <Link href="/leaderboard" className="hover:text-foreground">
            Leaderboard
          </Link>
          <Link href="/sign-in" className="hover:text-foreground">
            Sign In
          </Link>
        </div>
      </div>
    </footer>
  );
}
