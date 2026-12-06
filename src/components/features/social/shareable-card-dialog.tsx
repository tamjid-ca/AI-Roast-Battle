"use client";

import * as React from "react";
import { Copy, Crown, Download, Flame, Share2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

export type ShareCardPayload =
  | {
      kind: "roast";
      title: string;
      content: string;
      angle: string;
      style: string;
      intensity: string;
      authorHandle: string;
      subjectHandle?: string | null;
      score: number;
      fireCount: number;
      sharePath: string;
    }
  | {
      kind: "battle";
      topic: string;
      modeLabel: string;
      statusLabel: string;
      totalVotes: number;
      fighters: Array<{
        handle: string;
        displayName: string;
        roast: string;
        angle: string;
        score: number;
        isWinner: boolean;
      }>;
      sharePath: string;
    };

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/** Generate an offline dark-mode Obsidian/Ember PNG share card on an offscreen canvas. */
function renderCardPngBlob(
  payload: ShareCardPayload,
  fullUrl: string
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      resolve(null);
      return;
    }

    // Obsidian background + subtle Ember radial highlight
    ctx.fillStyle = "#09090B";
    ctx.fillRect(0, 0, 1200, 675);

    const glow = ctx.createRadialGradient(240, 120, 20, 240, 120, 580);
    glow.addColorStop(0, "rgba(249, 115, 22, 0.25)");
    glow.addColorStop(1, "rgba(9, 9, 11, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1200, 675);

    // Card frame
    ctx.strokeStyle = "rgba(249, 115, 22, 0.45)";
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 1128, 603);

    // Header badge
    ctx.fillStyle = "#F97316";
    ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("AI ROAST BATTLE", 72, 92);

    ctx.fillStyle = "#A1A1AA";
    ctx.font = "20px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      payload.kind === "roast"
        ? `${payload.angle.toUpperCase()} · ${payload.style.toUpperCase()} · ${payload.intensity.toUpperCase()}`
        : `${payload.modeLabel.toUpperCase()} · ${payload.statusLabel.toUpperCase()}`,
      72,
      128
    );

    if (payload.kind === "roast") {
      ctx.fillStyle = "#FAFAFA";
      ctx.font = "bold 38px system-ui, -apple-system, sans-serif";
      const lines = wrapCanvasText(ctx, `“${payload.content}”`, 1040, 5);
      lines.forEach((line, idx) => {
        ctx.fillText(line, 72, 230 + idx * 54);
      });

      ctx.fillStyle = "#FDBA74";
      ctx.font = "bold 24px monospace";
      const vsText = payload.subjectHandle
        ? `@${payload.authorHandle} vs @${payload.subjectHandle}`
        : `@${payload.authorHandle}`;
      ctx.fillText(vsText, 72, 540);

      ctx.fillStyle = "#D4D4D8";
      ctx.font = "22px monospace";
      ctx.fillText(
        `Fire: ${payload.fireCount}  |  Score: ${payload.score}`,
        72,
        580
      );
    } else {
      ctx.fillStyle = "#FAFAFA";
      ctx.font = "bold 32px system-ui, -apple-system, sans-serif";
      const topicLines = wrapCanvasText(ctx, payload.topic, 1040, 2);
      topicLines.forEach((line, idx) => {
        ctx.fillText(line, 72, 190 + idx * 42);
      });

      const previewFighters = payload.fighters.slice(0, 4);
      previewFighters.forEach((fighter, idx) => {
        const y = 300 + idx * 72;
        ctx.fillStyle = fighter.isWinner
          ? "rgba(249, 115, 22, 0.16)"
          : "rgba(24, 24, 27, 0.9)";
        ctx.fillRect(72, y, 1056, 58);

        ctx.fillStyle = fighter.isWinner ? "#FDBA74" : "#F4F4F5";
        ctx.font = "bold 22px monospace";
        ctx.fillText(
          `${fighter.isWinner ? "WINNER · " : ""}@${fighter.handle} (${fighter.score} pts)`,
          92,
          y + 36
        );
      });

      ctx.fillStyle = "#A1A1AA";
      ctx.font = "20px monospace";
      ctx.fillText(`Total community votes: ${payload.totalVotes}`, 72, 608);
    }

    ctx.fillStyle = "#71717A";
    ctx.font = "16px monospace";
    ctx.fillText(fullUrl.slice(0, 72), 660, 608);

    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

interface ShareableCardDialogProps {
  payload: ShareCardPayload;
  buttonSize?: "xs" | "sm";
}

/** Interactive social card preview, clipboard share summary, and PNG image exporter. */
export function ShareableCardDialog({
  payload,
  buttonSize = "xs",
}: ShareableCardDialogProps) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  const buildShareText = () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}${payload.sharePath}`;
    if (payload.kind === "roast") {
      return `🔥 AI Roast Battle (@${payload.authorHandle}): "${payload.content}" — Vote at ${url}`;
    }
    const handles = payload.fighters.map((f) => `@${f.handle}`).join(" vs ");
    return `⚔️ AI Roast Battle (${payload.modeLabel}): ${payload.topic} [${handles}] — ${url}`;
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      toast({ title: "Share post & link copied", variant: "success" });
    } catch {
      toast({ title: "Clipboard blocked", variant: "error" });
    }
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const url = `${window.location.origin}${payload.sharePath}`;
      const blob = await renderCardPngBlob(payload, url);
      if (!blob) {
        toast({ title: "Could not render image card", variant: "error" });
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download =
        payload.kind === "roast"
          ? "ai-roast-card.png"
          : "ai-roast-battle-card.png";
      anchor.click();
      URL.revokeObjectURL(objectUrl);
      toast({ title: "PNG share card downloaded", variant: "success" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size={buttonSize} className="gap-1.5">
          <Share2 className="size-3.5" aria-hidden="true" />
          Share Card
        </Button>
      </DialogTrigger>

      <DialogContent className="border-white/10 bg-zinc-950 text-zinc-100 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-orange-400" aria-hidden="true" />
            Shareable Roast Card
          </DialogTitle>
          <DialogDescription>
            Download a crisp 1200×675 PNG card or copy a ready-to-post link.
          </DialogDescription>
        </DialogHeader>

        <div className="relative overflow-hidden rounded-xl border border-orange-500/40 bg-gradient-to-br from-orange-500/15 via-zinc-950 to-red-600/15 p-5 shadow-[0_0_24px_-8px_rgba(249,115,22,0.4)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-heading text-xs font-bold tracking-wider text-orange-400 uppercase">
              <Flame className="size-3.5" aria-hidden="true" />
              AI Roast Battle
            </span>
            <Badge variant="outline" className="border-white/15 text-[11px]">
              {payload.kind === "roast" ? payload.angle : payload.modeLabel}
            </Badge>
          </div>

          {payload.kind === "roast" ? (
            <div className="space-y-3">
              <p className="font-heading text-base leading-relaxed font-medium text-white">
                &ldquo;{payload.content}&rdquo;
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-xs text-zinc-300">
                <span>@{payload.authorHandle}</span>
                <span>
                  {payload.fireCount} Fire · Score {payload.score}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="font-heading text-base font-semibold text-white">
                {payload.topic}
              </p>
              <div className="space-y-1.5">
                {payload.fighters.slice(0, 4).map((fighter) => (
                  <div
                    key={fighter.handle}
                    className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                      fighter.isWinner
                        ? "border-orange-500/50 bg-orange-500/15 text-orange-200"
                        : "border-white/10 bg-zinc-900/70 text-zinc-200"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      {fighter.isWinner ? (
                        <Crown className="size-3.5 text-orange-400" />
                      ) : null}
                      @{fighter.handle}
                    </span>
                    <span className="font-mono font-semibold">
                      {fighter.score} pts
                    </span>
                  </div>
                ))}
              </div>
              <p className="font-mono text-[11px] text-zinc-400">
                {payload.statusLabel} · {payload.totalVotes} community votes
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopySummary()}
            className="gap-1.5"
          >
            <Copy className="size-3.5" aria-hidden="true" />
            Copy Post &amp; Link
          </Button>
          <Button
            type="button"
            variant="flame"
            size="sm"
            disabled={downloading}
            onClick={() => void handleDownloadPng()}
            className="gap-1.5"
          >
            <Download className="size-3.5" aria-hidden="true" />
            Download PNG Card
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
