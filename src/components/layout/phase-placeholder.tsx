import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  RoastCardSkeleton,
  StatusBanner,
} from "@/components/ui/feedback";

interface PhaseShellViewProps {
  title: string;
  description: string;
  phaseLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: LucideIcon;
}

/** Honest Phase 1 layout placeholder showing shell navigation and upcoming phase status. */
export function PhaseShellView({
  title,
  description,
  phaseLabel,
  emptyTitle,
  emptyDescription,
  icon,
}: PhaseShellViewProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={phaseLabel}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              Back to Overview
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <StatusBanner
        variant="info"
        title={`${phaseLabel} module`}
        description="The dark-mode navigation shell and UI primitives are active. Database and API functionality for this view will be wired in its scheduled phase."
      />

      <EmptyState
        icon={icon}
        title={emptyTitle}
        description={emptyDescription}
        action={
          <Button asChild variant="flame" size="sm">
            <Link href="/">Explore Landing Page</Link>
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
        <RoastCardSkeleton />
        <RoastCardSkeleton />
      </div>
    </div>
  );
}
