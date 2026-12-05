import type { Metadata } from "next";
import { Bookmark } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "Saved Roasts" };

export default function SavedPage() {
  return (
    <PhaseShellView
      title="Saved Roasts"
      description="Your personal collection of bookmarked community burns and private AI roasts."
      phaseLabel="Phase 8"
      emptyTitle="Bookmarks activate in Phase 8"
      emptyDescription="Saved roasts and social collections will sync with your MongoDB account in Phase 8."
      icon={Bookmark}
    />
  );
}
