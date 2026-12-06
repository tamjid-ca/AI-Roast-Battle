import { RoastCardSkeleton } from "@/components/ui/feedback";
import { Skeleton } from "@/components/ui/skeleton";

export default function AppLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading content">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <RoastCardSkeleton />
        <RoastCardSkeleton />
      </div>
    </div>
  );
}
