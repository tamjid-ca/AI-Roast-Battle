"use client";

import * as React from "react";
import {
  Copy,
  Flame,
  Scale,
  ShieldCheck,
  Sparkles,
  Swords,
  ThumbsDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

interface IntensitySample {
  key: "mild" | "savage" | "nuclear";
  label: string;
  angle: string;
  roast: string;
  fireCount: number;
  midCount: number;
  trashCount: number;
}

const INTENSITY_SAMPLES: IntensitySample[] = [
  {
    key: "mild",
    label: "Mild",
    angle: "Observational",
    roast:
      "Your bio reads like a LinkedIn post that got rejected for trying too hard to sound mysterious on a Tuesday morning.",
    fireCount: 42,
    midCount: 11,
    trashCount: 2,
  },
  {
    key: "savage",
    label: "Savage",
    angle: "Deadpan",
    roast:
      "You call yourself a 'serial builder,' which is an impressive rebrand for owning forty-seven abandoned domains and zero deployed tabs.",
    fireCount: 128,
    midCount: 9,
    trashCount: 3,
  },
  {
    key: "nuclear",
    label: "Nuclear",
    angle: "Hyperbole",
    roast:
      "Even your Spotify Wrapped tried to skip the recap and recommend a two-week digital detox.",
    fireCount: 294,
    midCount: 14,
    trashCount: 5,
  },
];

/** Interactive preview card showcasing dark-mode UI primitives and roast intensity modes. */
export function LandingPreview() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] =
    React.useState<IntensitySample["key"]>("savage");

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Sample roast copied",
        description: "Ready to paste into your group chat.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Clipboard blocked",
        description: "Select and copy the roast text manually.",
        variant: "error",
      });
    }
  };

  return (
    <Card className="border-white/10 bg-card/95 shadow-2xl shadow-black/60">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-orange-500/15 text-orange-400">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-sm">Live Roast Output Preview</CardTitle>
              <CardDescription className="text-xs">
                Switch heat levels to preview punchline delivery
              </CardDescription>
            </div>
          </div>

          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="xs">
                <ShieldCheck className="size-3" aria-hidden="true" />
                House Rules
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Arena Safety & Scoring Rules</DialogTitle>
                <DialogDescription>
                  Savage comedy with hard boundaries and fair scoring.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
                <p>
                  <strong className="text-foreground">Playful Targets:</strong>{" "}
                  Roasts focus on bios, habits, contradictions, and creative
                  exaggeration — never slurs, hate speech, threats, or PII.
                </p>
                <p>
                  <strong className="text-foreground">Fair Voting:</strong> One
                  verified reaction per user per target. Self-votes are blocked
                  on the server.
                </p>
              </div>
              <DialogFooter showCloseButton />
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        <Tabs
          value={activeTab}
          onValueChange={(value) =>
            setActiveTab(value as IntensitySample["key"])
          }
        >
          <TabsList className="grid w-full grid-cols-3 bg-secondary">
            {INTENSITY_SAMPLES.map((sample) => (
              <TabsTrigger key={sample.key} value={sample.key}>
                {sample.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {INTENSITY_SAMPLES.map((sample) => (
            <TabsContent key={sample.key} value={sample.key} className="pt-4">
              <div className="space-y-4 rounded-xl border border-border bg-secondary/45 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="ember">{sample.angle}</Badge>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Sample · {sample.label} Heat
                  </span>
                </div>

                <p className="text-base leading-relaxed font-medium text-foreground">
                  &ldquo;{sample.roast}&rdquo;
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5 font-mono text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/25 bg-orange-500/10 px-2 py-1 text-orange-300">
                      <Flame className="size-3.5" aria-hidden="true" />
                      {sample.fireCount}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-yellow-500/25 bg-yellow-500/10 px-2 py-1 text-yellow-300">
                      <Scale className="size-3.5" aria-hidden="true" />
                      {sample.midCount}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-1 text-muted-foreground">
                      <ThumbsDown className="size-3.5" aria-hidden="true" />
                      {sample.trashCount}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => handleCopy(sample.roast)}
                  >
                    <Copy className="size-3" aria-hidden="true" />
                    Copy
                  </Button>
                </div>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>

      <CardFooter className="justify-between bg-secondary/30 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Swords className="size-3.5 text-orange-400" aria-hidden="true" />
          24h Battle Voting Windows
        </span>
        <span className="font-mono text-orange-300">Dark Mode Only</span>
      </CardFooter>
    </Card>
  );
}
