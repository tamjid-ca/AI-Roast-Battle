"use client";

import * as React from "react";
import { Bookmark, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface SaveRoastButtonProps {
  roastId: string;
  initialSaved: boolean;
  initialSaveCount: number;
  isAuthenticated: boolean;
  onChanged?: (next: { saved: boolean; saveCount: number }) => void;
}

/** Interactive bookmark toggle button synced with /api/roasts/[id]/save. */
export function SaveRoastButton({
  roastId,
  initialSaved,
  initialSaveCount,
  isAuthenticated,
  onChanged,
}: SaveRoastButtonProps) {
  const { toast } = useToast();
  const [savedState, setSavedState] = React.useState<{
    roastId: string;
    saved: boolean;
    saveCount: number;
  } | null>(null);
  const [pending, setPending] = React.useState(false);

  const saved = savedState?.roastId === roastId ? savedState.saved : initialSaved;
  const saveCount =
    savedState?.roastId === roastId ? savedState.saveCount : initialSaveCount;

  const handleToggle = async () => {
    if (!isAuthenticated) {
      toast({
        title: "Sign in required",
        description: "Sign in to bookmark roasts to your Saved Vault.",
        variant: "error",
      });
      return;
    }
    if (pending) return;

    setPending(true);
    try {
      const res = await fetch(`/api/roasts/${roastId}/save`, {
        method: saved ? "DELETE" : "POST",
      });
      const json = (await res.json()) as {
        data?: { saved: boolean; saveCount: number };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        toast({
          title: "Could not update bookmark",
          description: json.error?.message ?? "Try again shortly",
          variant: "error",
        });
        return;
      }

      setSavedState({
        roastId,
        saved: json.data.saved,
        saveCount: json.data.saveCount,
      });
      onChanged?.(json.data);
      toast({
        title: json.data.saved ? "Saved to bookmarks" : "Removed bookmark",
        variant: "success",
      });
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant={saved ? "secondary" : "ghost"}
      size="xs"
      disabled={pending}
      onClick={() => void handleToggle()}
      aria-pressed={saved}
      className={
        saved
          ? "gap-1 border border-orange-500/40 bg-orange-500/15 text-orange-300"
          : "gap-1 text-zinc-400 hover:text-orange-300"
      }
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Bookmark
          className={`size-3.5 ${saved ? "fill-current" : ""}`}
          aria-hidden="true"
        />
      )}
      <span className="font-mono">{saveCount}</span>
    </Button>
  );
}
