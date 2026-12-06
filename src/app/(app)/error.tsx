"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function AppSegmentError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  return <RouteErrorFallback error={error} onRetry={retry ?? reset} />;
}
