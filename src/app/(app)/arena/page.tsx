import type { Metadata } from "next";
import { Flame } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "Public Arena" };

export default function ArenaPage() {
  return (
    <PhaseShellView
      title="Public Roast Arena"
      description="Step onto the hot seat, browse community burns, and vote on the funniest submissions."
      phaseLabel="Phase 4"
      emptyTitle="Arena feed activates in Phase 4"
      emptyDescription="Community roast requests, paginated feeds, comments, and moderation hooks will connect to MongoDB here."
      icon={Flame}
    />
  );
}
