"use client";

import * as React from "react";
import Link from "next/link";
import { Flame, Flag, Loader2, ShieldAlert, Swords } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/feedback";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import type { ArenaRequestStatus } from "@/models/roast-request.model";
import type {
  EnrichedArenaRequestDTO,
  EnrichedRoastDTO,
} from "@/services/arena.service";

interface HotSeatRevengePanelProps {
  request: EnrichedArenaRequestDTO;
  roasts: EnrichedRoastDTO[];
  initialRevengeRoast: EnrichedRoastDTO | null;
  isOwner: boolean;
}

/** OP response bar on Hot Seat details: accept loss cleanly or drop a Revenge Roast. */
export function HotSeatRevengePanel({
  request,
  roasts,
  initialRevengeRoast,
  isOwner,
}: HotSeatRevengePanelProps) {
  const { toast } = useToast();
  const [status, setStatus] = React.useState<ArenaRequestStatus>(request.status);
  const [revengeRoast, setRevengeRoast] =
    React.useState<EnrichedRoastDTO | null>(initialRevengeRoast);
  const [targetRoastId, setTargetRoastId] = React.useState(
    roasts[0]?.id ?? ""
  );
  const [content, setContent] = React.useState("");
  const [submitting, setSubmitting] = React.useState<
    "idle" | "accept_loss" | "revenge_roast"
  >("idle");

  const submitAction = async (action: "accept_loss" | "revenge_roast") => {
    setSubmitting(action);
    try {
      const res = await fetch(`/api/arena/requests/${request.id}/revenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "accept_loss"
            ? { action: "accept_loss" }
            : {
                action: "revenge_roast",
                content,
                targetRoastId: targetRoastId || undefined,
              }
        ),
      });

      const json = (await res.json()) as {
        data?: {
          request: EnrichedArenaRequestDTO;
          revengeRoast: EnrichedRoastDTO | null;
        };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        toast({
          title: "Action failed",
          description: json.error?.message ?? "Try again",
          variant: "error",
        });
        return;
      }

      setStatus(json.data.request.status);
      if (json.data.revengeRoast) {
        setRevengeRoast(json.data.revengeRoast);
        setContent("");
      }

      toast({
        title:
          action === "accept_loss"
            ? "Accepted the L gracefully"
            : "Revenge Roast published!",
        variant: "success",
      });
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setSubmitting("idle");
    }
  };

  return (
    <div className="space-y-4">
      {status === "loss_accepted" && (
        <StatusBanner
          variant="warning"
          title={`@${request.author?.username ?? "OP"} accepted the loss`}
          description="The hot-seat author tipped their hat to the crowd — though a Revenge Roast can still fly back."
        />
      )}

      {revengeRoast && (
        <Card className="border-red-500/40 bg-gradient-to-br from-red-500/10 via-zinc-950 to-orange-500/10">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge className="border-red-500/40 bg-red-500/20 text-red-200">
                  <Flame className="mr-1 size-3" aria-hidden="true" />
                  Revenge Roast
                </Badge>
                {revengeRoast.subject && (
                  <span className="text-xs text-zinc-300">
                    Targeting @{revengeRoast.subject.username}
                  </span>
                )}
              </div>
              <Button asChild variant="outline" size="xs">
                <Link href={`/roasts/${revengeRoast.id}`}>Open Thread</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-zinc-100">
              &ldquo;{revengeRoast.content}&rdquo;
            </p>
          </CardContent>
        </Card>
      )}

      {isOwner && (status === "open" || status === "loss_accepted") && (
        <Card className="border-orange-500/30 bg-zinc-950/90">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Swords className="size-4 text-orange-400" aria-hidden="true" />
              Original Poster Response
            </CardTitle>
            <CardDescription>
              Tap out gracefully or fire a public Revenge Roast right back at
              the crowd.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {roasts.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="revenge-target">Target Roaster</Label>
                <select
                  id="revenge-target"
                  value={targetRoastId}
                  onChange={(e) => setTargetRoastId(e.target.value)}
                  className="h-9 w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 text-sm text-zinc-100"
                >
                  {roasts.map((item) => (
                    <option key={item.id} value={item.id}>
                      @{item.author?.username ?? "roaster"} — &ldquo;
                      {item.content.slice(0, 48)}...&rdquo;
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="revenge-content">
                Revenge Roast ({content.length}/360)
              </Label>
              <Textarea
                id="revenge-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                maxLength={360}
                placeholder="Write a sharp comeback line to turn the tables..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="flame"
                size="sm"
                disabled={submitting !== "idle" || content.trim().length < 10}
                onClick={() => void submitAction("revenge_roast")}
                className="gap-1.5"
              >
                {submitting === "revenge_roast" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <ShieldAlert className="size-3.5" aria-hidden="true" />
                )}
                Drop Revenge Roast
              </Button>

              {status === "open" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting !== "idle"}
                  onClick={() => void submitAction("accept_loss")}
                  className="gap-1.5"
                >
                  {submitting === "accept_loss" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Flag className="size-3.5" aria-hidden="true" />
                  )}
                  Accept Loss
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
