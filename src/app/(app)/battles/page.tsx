import type { Metadata } from "next";
import { Swords } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "1v1 Battles" };

export default function BattlesPage() {
  return (
    <PhaseShellView
      title="Roast Battles"
      description="Challenge friends or random opponents to 1v1 AI-assisted matchups with 24-hour community voting."
      phaseLabel="Phase 6"
      emptyTitle="1v1 Battle Arena activates in Phase 6"
      emptyDescription="Battle creation, friend invites, participant bio submissions, and atomic vote finalization launch in Phase 6."
      icon={Swords}
    />
  );
}
