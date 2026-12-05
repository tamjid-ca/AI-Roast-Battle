import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Info,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

/** Consistent empty-state card with Lucide icon and optional action. */
export function EmptyState({
  icon: Icon = Flame,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <Card
      className={cn(
        "border-dashed border-white/12 bg-card/70 text-center",
        className
      )}
    >
      <CardContent className="flex flex-col items-center justify-center gap-3 py-10">
        <div className="flex size-11 items-center justify-center rounded-full border border-orange-500/25 bg-orange-500/10 text-orange-400">
          <Icon className="size-5" aria-hidden="true" />
        </div>
        <div className="max-w-md space-y-1">
          <h3 className="font-heading text-base font-semibold text-foreground">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        {action && <div className="pt-2">{action}</div>}
      </CardContent>
    </Card>
  );
}

type BannerVariant = "error" | "success" | "warning" | "info";

const bannerStyles: Record<
  BannerVariant,
  { container: string; icon: LucideIcon; iconColor: string }
> = {
  error: {
    container: "border-red-500/30 bg-red-500/10 text-red-200",
    icon: AlertTriangle,
    iconColor: "text-red-400",
  },
  success: {
    container: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
    icon: CheckCircle2,
    iconColor: "text-emerald-400",
  },
  warning: {
    container: "border-amber-500/30 bg-amber-500/10 text-amber-200",
    icon: AlertTriangle,
    iconColor: "text-amber-400",
  },
  info: {
    container: "border-orange-500/25 bg-orange-500/10 text-zinc-200",
    icon: Info,
    iconColor: "text-orange-400",
  },
};

interface StatusBannerProps {
  variant?: BannerVariant;
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/** Accessible inline status feedback banner for error, success, and info states. */
export function StatusBanner({
  variant = "info",
  title,
  description,
  onRetry,
  retryLabel = "Try again",
  className,
}: StatusBannerProps) {
  const style = bannerStyles[variant];
  const Icon = style.icon;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-col gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
        style.container,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Icon
          className={cn("mt-0.5 size-4.5 shrink-0", style.iconColor)}
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="font-medium">{title}</p>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="shrink-0 self-start sm:self-center"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/** Loading skeleton mirroring a roast or battle card. */
export function RoastCardSkeleton() {
  return (
    <Card className="bg-card/90">
      <CardHeader className="flex flex-row items-center gap-3">
        <Skeleton className="size-9 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-5 w-16 rounded-full" />
      </CardHeader>
      <CardContent className="space-y-2.5">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
      </CardContent>
      <CardFooter className="justify-between bg-transparent">
        <div className="flex gap-2">
          <Skeleton className="h-7 w-14 rounded-md" />
          <Skeleton className="h-7 w-14 rounded-md" />
          <Skeleton className="h-7 w-14 rounded-md" />
        </div>
        <Skeleton className="h-7 w-20 rounded-md" />
      </CardFooter>
    </Card>
  );
}
