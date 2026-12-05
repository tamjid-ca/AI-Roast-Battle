import Link from "next/link";
import { Flame } from "lucide-react";
import { cn } from "cn";

interface BrandMarkProps {
  href?: string;
  compact?: boolean;
  className?: string;
}

/** Brand emblem and wordmark for AI Roast Battle. */
export function BrandMark({
  href = "/",
  compact = false,
  className,
}: BrandMarkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className="flame-gradient flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-950 shadow-sm shadow-orange-950/60">
        <Flame className="size-4.5 stroke-[2.4]" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="font-heading text-base font-bold tracking-tight text-foreground">
          AI Roast <span className="flame-text-gradient">Battle</span>
        </span>
      )}
    </Link>
  );
}
