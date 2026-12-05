import Link from "next/link";
import { Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";

export default function NotFound() {
  return (
    <div className="obsidian-surface flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <EmptyState
          icon={Flame}
          title="404 — Page Roasted Into Ash"
          description="That URL does not exist in the arena. Head back to the main stage or browse active battles."
          action={
            <div className="flex gap-2">
              <Button asChild variant="flame" size="sm">
                <Link href="/">Return Home</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/arena">Open Arena</Link>
              </Button>
            </div>
          }
        />
      </div>
    </div>
  );
}
