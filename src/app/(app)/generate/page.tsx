import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "AI Roast Generator" };

export default function GeneratePage() {
  return (
    <PhaseShellView
      title="AI Roast Generator"
      description="Generate 3–5 custom roasts across Mild to Nuclear heat via OpenRouter."
      phaseLabel="Phase 3"
      emptyTitle="OpenRouter roast engine activates in Phase 3"
      emptyDescription="Bio input, intensity controls, regeneration, and private/public roast publishing will be built in Phase 3."
      icon={Sparkles}
    />
  );
}
