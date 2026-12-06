"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function RootError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  return (
    <RouteErrorFallback
      error={error}
      onRetry={retry ?? reset}
      homeHref="/"
      homeLabel="Return Home"
      fullScreen
    />
  );
}
