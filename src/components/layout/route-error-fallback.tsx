"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";

interface RouteErrorFallbackProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  description?: string;
  homeHref?: string;
  homeLabel?: string;
  fullScreen?: boolean;
}

/** Shared dark-mode error recovery view for route segment boundaries. */
export function RouteErrorFallback({
  error,
  onRetry,
  title = "The Arena Hit an Unexpected Snag",
  description = "A server or network hiccup interrupted this stage. Retry the request or head back safely.",
  homeHref = "/arena",
  homeLabel = "Open Arena",
  fullScreen = false,
}: RouteErrorFallbackProps) {
  React.useEffect(() => {
    console.error("Route error boundary caught:", error);
  }, [error]);

  const digest =
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
      ? (error as { digest: string }).digest
      : null;

  return (
    <div
      className={
        fullScreen
          ? "obsidian-surface flex min-h-screen items-center justify-center bg-background px-4"
          : "flex min-h-[50vh] items-center justify-center px-4 py-12"
      }
    >
      <div className="w-full max-w-md space-y-3">
        <EmptyState
          icon={AlertTriangle}
          title={title}
          description={
            digest ? `${description} (Ref: ${digest})` : description
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {onRetry && (
                <Button
                  type="button"
                  variant="flame"
                  size="sm"
                  onClick={onRetry}
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Try Again
                </Button>
              )}
              <Button asChild variant="outline" size="sm">
                <Link href={homeHref}>{homeLabel}</Link>
              </Button>
            </div>
          }
        />
      </div>
    </div>
  );
}
