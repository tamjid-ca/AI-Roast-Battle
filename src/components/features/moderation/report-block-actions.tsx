"use client";

import * as React from "react";
import { Ban, Flag, Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
} from "@/lib/constants";

const REASON_LABELS: Record<ReportReason, string> = {
  hate_speech: "Hate Speech / Slurs",
  harassment: "Targeted Harassment",
  violence: "Violence / Threats",
  pii_doxxing: "Private Info / Doxxing",
  nsfw_minor: "Child Safety / Exploitation",
  spam: "Spam / Bot Abuse",
  other: "Other Policy Violation",
};

interface ReportDialogButtonProps {
  targetType: ReportTargetType;
  targetId: string;
  isAuthenticated: boolean;
  label?: string;
}

export function ReportDialogButton({
  targetType,
  targetId,
  isAuthenticated,
  label = "Report",
}: ReportDialogButtonProps) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<ReportReason>("harassment");
  const [details, setDetails] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        toast({
          title: "Report failed",
          description: json.error?.message || "Could not submit report.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Report submitted",
        description: "Moderators will review this item.",
        variant: "success",
      });
      setOpen(false);
      setDetails("");
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="xs">
          <Flag className="size-3" aria-hidden="true" />
          <span>{label}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report Content</DialogTitle>
          <DialogDescription>
            Flag content that crosses safety boundaries into targeted harm,
            slurs, doxxing, or threats.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Reason</Label>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {REPORT_REASONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReason(item)}
                  aria-pressed={reason === item}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    reason === item
                      ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                      : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {REASON_LABELS[item]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-details">Additional context (optional)</Label>
            <Textarea
              id="report-details"
              maxLength={400}
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain what policy rule was violated..."
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              disabled={submitting}
            >
              {submitting && (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              )}
              Submit Report
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface BlockUserButtonProps {
  targetUserId: string;
  targetUsername?: string | null;
  isAuthenticated: boolean;
  onBlocked?: (blockedUserId: string) => void;
}

export function BlockUserButton({
  targetUserId,
  targetUsername,
  isAuthenticated,
  onBlocked,
}: BlockUserButtonProps) {
  const { toast } = useToast();
  const [busy, setBusy] = React.useState(false);

  if (!isAuthenticated) return null;

  const handleBlock = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${targetUserId}/block`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        toast({
          title: "Block failed",
          description: json.error?.message || "Could not block user.",
          variant: "error",
        });
        return;
      }
      toast({
        title: `Blocked ${targetUsername ? `@${targetUsername}` : "user"}`,
        description: "Their roasts, requests, and comments are now hidden.",
        variant: "success",
      });
      onBlocked?.(targetUserId);
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      disabled={busy}
      onClick={() => void handleBlock()}
    >
      <Ban className="size-3" aria-hidden="true" />
      <span>Block</span>
    </Button>
  );
}
