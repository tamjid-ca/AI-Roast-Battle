"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Check,
  Copy,
  Flame,
  Globe,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Sparkles,
  Trash2,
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
  EmptyState,
  RoastCardSkeleton,
  StatusBanner,
} from "@/components/ui/feedback";
import { Label } from "@/components/ui/label";
import { FadeIn } from "@/components/ui/motion";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  ROAST_INTENSITIES,
  ROAST_STYLES,
  type RoastIntensity,
  type RoastStyle,
} from "@/lib/scoring";
import type { RoastGenerationDTO } from "@/repositories/roast-generation.repository";
import type { RoastDTO } from "@/repositories/roast.repository";

interface RoastGeneratorStudioProps {
  isAuthenticated: boolean;
  defaultStyle: RoastStyle;
  profileBio: string;
  initialSavedRoasts: RoastDTO[];
}

const INTENSITY_LABELS: Record<RoastIntensity, string> = {
  mild: "Mild",
  medium: "Medium",
  savage: "Savage",
  nuclear: "Nuclear",
};

const COUNT_OPTIONS = [3, 4, 5] as const;

/** Interactive AI Roast Generator studio for creating, regenerating, and saving roasts. */
export function RoastGeneratorStudio({
  isAuthenticated,
  defaultStyle,
  profileBio,
  initialSavedRoasts,
}: RoastGeneratorStudioProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [bioOrPrompt, setBioOrPrompt] = React.useState("");
  const [style, setStyle] = React.useState<RoastStyle>(defaultStyle);
  const [intensity, setIntensity] = React.useState<RoastIntensity>("savage");
  const [count, setCount] = React.useState<(typeof COUNT_OPTIONS)[number]>(4);

  const [generation, setGeneration] =
    React.useState<RoastGenerationDTO | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = React.useState<
    string | null
  >(null);
  const [savedRoasts, setSavedRoasts] =
    React.useState<RoastDTO[]>(initialSavedRoasts);

  const [loadingMode, setLoadingMode] = React.useState<
    "idle" | "generating" | "regenerating" | "saving"
  >("idle");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [busyRoastId, setBusyRoastId] = React.useState<string | null>(null);

  const isGenerating =
    loadingMode === "generating" || loadingMode === "regenerating";

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied roast",
        description: "Ready to paste or share.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Clipboard blocked",
        description: "Copy the text manually from the card.",
        variant: "error",
      });
    }
  };

  const runGeneration = async (mode: "generate" | "regenerate") => {
    setErrorMessage(null);
    setLoadingMode(mode === "generate" ? "generating" : "regenerating");

    try {
      const endpoint =
        mode === "generate" ? "/api/roasts/generate" : "/api/roasts/regenerate";
      const bodyPayload =
        mode === "generate"
          ? { bioOrPrompt, style, intensity, count }
          : {
              generationId: generation?.id,
              style,
              intensity,
              count,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      const json = (await res.json()) as {
        data?: RoastGenerationDTO;
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        setErrorMessage(
          json.error?.message || "Could not generate roasts. Please retry."
        );
        return;
      }

      setGeneration(json.data);
      setSelectedCandidateId(json.data.candidates[0]?.candidateId ?? null);
    } catch {
      setErrorMessage("Network error while contacting the roast engine.");
    } finally {
      setLoadingMode("idle");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runGeneration("generate");
  };

  const handleSaveSelected = async (visibility: "public" | "private") => {
    if (!generation || !selectedCandidateId) return;
    setErrorMessage(null);
    setLoadingMode("saving");

    try {
      const res = await fetch("/api/roasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generationId: generation.id,
          candidateId: selectedCandidateId,
          visibility,
        }),
      });

      const json = (await res.json()) as {
        data?: RoastDTO;
        meta?: { alreadySaved?: boolean };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        setErrorMessage(json.error?.message || "Could not save roast.");
        return;
      }

      const saved = json.data;
      setSavedRoasts((prev) => [
        saved,
        ...prev.filter((item) => item.id !== saved.id),
      ]);

      toast({
        title:
          visibility === "public"
            ? "Published to Public Arena"
            : "Saved privately",
        description: json.meta?.alreadySaved
          ? "Updated existing saved roast."
          : "Added to your roast vault.",
        variant: "success",
      });
    } catch {
      setErrorMessage("Network error while saving roast.");
    } finally {
      setLoadingMode("idle");
    }
  };

  const handleToggleVisibility = async (roast: RoastDTO) => {
    const nextVisibility = roast.visibility === "public" ? "private" : "public";
    setBusyRoastId(roast.id);
    try {
      const res = await fetch(`/api/roasts/${roast.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      const json = (await res.json()) as { data?: RoastDTO };
      if (!res.ok || !json.data) {
        toast({ title: "Update failed", variant: "error" });
        return;
      }
      setSavedRoasts((prev) =>
        prev.map((item) => (item.id === roast.id ? json.data! : item))
      );
      toast({
        title:
          nextVisibility === "public" ? "Roast is now public" : "Roast set to private",
        variant: "success",
      });
    } finally {
      setBusyRoastId(null);
    }
  };

  const handleDeleteRoast = async (roastId: string) => {
    setBusyRoastId(roastId);
    try {
      const res = await fetch(`/api/roasts/${roastId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast({ title: "Could not delete roast", variant: "error" });
        return;
      }
      setSavedRoasts((prev) => prev.filter((item) => item.id !== roastId));
      toast({ title: "Roast deleted", variant: "success" });
    } finally {
      setBusyRoastId(null);
    }
  };

  return (
    <div className="space-y-8">
      {!isAuthenticated && (
        <StatusBanner
          variant="info"
          title="Sign in required to generate and save AI roasts"
          description="Authentication protects OpenRouter usage limits and lets you keep roasts private or publish to the arena."
          retryLabel="Sign In"
          onRetry={() => {
            router.push("/sign-in?callbackUrl=/generate");
          }}
        />
      )}

      {errorMessage && (
        <StatusBanner
          variant="error"
          title={errorMessage}
          onRetry={
            isAuthenticated && bioOrPrompt.trim().length >= 10
              ? () =>
                  void runGeneration(generation ? "regenerate" : "generate")
              : undefined
          }
          retryLabel="Retry"
        />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Prompt configuration panel */}
        <Card className="border-border bg-card lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-orange-400" aria-hidden="true" />
              Roast Setup
            </CardTitle>
            <CardDescription>
              Drop a bio, hot take, or habit. We&apos;ll craft 3–5 distinct
              angles.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="roast-bio-input">Bio or Prompt</Label>
                  <div className="flex items-center gap-2">
                    {profileBio && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setBioOrPrompt(profileBio)}
                      >
                        Use My Bio
                      </Button>
                    )}
                    <span className="font-mono text-xs text-muted-foreground">
                      {bioOrPrompt.length}/400
                    </span>
                  </div>
                </div>
                <Textarea
                  id="roast-bio-input"
                  required
                  minLength={10}
                  maxLength={400}
                  rows={4}
                  disabled={!isAuthenticated || isGenerating}
                  value={bioOrPrompt}
                  onChange={(e) => setBioOrPrompt(e.target.value)}
                  placeholder="e.g. Product designer who drinks oat-milk espresso at 9 PM, owns 12 unread productivity books, and swears my side project launches next Monday."
                />
              </div>

              <div className="space-y-2">
                <Label>Roast Style</Label>
                <div className="grid grid-cols-2 gap-2">
                  {ROAST_STYLES.map((item) => {
                    const active = style === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        disabled={!isAuthenticated || isGenerating}
                        onClick={() => setStyle(item)}
                        aria-pressed={active}
                        className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                          active
                            ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                            : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Heat Intensity</Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {ROAST_INTENSITIES.map((item) => {
                    const active = intensity === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        disabled={!isAuthenticated || isGenerating}
                        onClick={() => setIntensity(item)}
                        aria-pressed={active}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
                          active
                            ? item === "nuclear"
                              ? "border-red-500/60 bg-red-500/20 text-red-300"
                              : "border-orange-500/50 bg-orange-500/15 text-orange-300"
                            : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {INTENSITY_LABELS[item]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Variations per Batch</Label>
                <div className="grid grid-cols-3 gap-2">
                  {COUNT_OPTIONS.map((num) => (
                    <button
                      key={num}
                      type="button"
                      disabled={!isAuthenticated || isGenerating}
                      onClick={() => setCount(num)}
                      aria-pressed={count === num}
                      className={`rounded-lg border py-1.5 font-mono text-xs font-medium transition-colors ${
                        count === num
                          ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                          : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {num} Roasts
                    </button>
                  ))}
                </div>
              </div>

              {isAuthenticated ? (
                <Button
                  type="submit"
                  variant="flame"
                  className="w-full"
                  disabled={isGenerating || bioOrPrompt.trim().length < 10}
                >
                  {isGenerating ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Flame className="size-4" aria-hidden="true" />
                  )}
                  {loadingMode === "generating"
                    ? "Cooking Roasts..."
                    : "Generate Roasts"}
                </Button>
              ) : (
                <Button asChild variant="flame" className="w-full">
                  <Link href="/sign-in?callbackUrl=/generate">
                    <LogIn className="size-4" aria-hidden="true" />
                    Sign In to Generate
                  </Link>
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Results stage */}
        <div className="space-y-4 lg:col-span-7">
          {isGenerating ? (
            <div className="space-y-4">
              <StatusBanner
                variant="info"
                title={
                  loadingMode === "regenerating"
                    ? "Writing fresh comedic angles..."
                    : "Heating up OpenRouter..."
                }
                description="Crafting punchlines tailored to your style and intensity."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <RoastCardSkeleton />
                <RoastCardSkeleton />
                <RoastCardSkeleton />
                <RoastCardSkeleton />
              </div>
            </div>
          ) : generation ? (
            <FadeIn className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="ember" className="capitalize">
                    {generation.style} · {generation.intensity}
                  </Badge>
                  <span className="font-mono">
                    {generation.candidates.length} angles ·{" "}
                    {generation.latencyMs}ms
                  </span>
                  {generation.regenerationCount > 0 && (
                    <Badge variant="outline">
                      Take #{generation.regenerationCount + 1}
                    </Badge>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    isGenerating ||
                    loadingMode === "saving" ||
                    generation.regenerationCount >= 5
                  }
                  onClick={() => void runGeneration("regenerate")}
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Regenerate
                </Button>
              </div>

              <div className="grid gap-3">
                {generation.candidates.map((candidate) => {
                  const isSelected =
                    selectedCandidateId === candidate.candidateId;
                  return (
                    <Card
                      key={candidate.candidateId}
                      onClick={() =>
                        setSelectedCandidateId(candidate.candidateId)
                      }
                      className={`cursor-pointer transition-all ${
                        isSelected
                          ? "border-orange-500/60 bg-orange-500/[0.07] ring-1 ring-orange-500/40"
                          : "border-border bg-card hover:border-white/20"
                      }`}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={isSelected ? "ember" : "outline"}>
                            {candidate.angle}
                          </Badge>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleCopy(candidate.content);
                              }}
                            >
                              <Copy className="size-3" aria-hidden="true" />
                              Copy
                            </Button>
                            {isSelected && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-orange-300">
                                <Check className="size-3.5" aria-hidden="true" />
                                Picked
                              </span>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm leading-relaxed text-foreground">
                          &ldquo;{candidate.content}&rdquo;
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card className="border-border bg-secondary/35">
                <CardFooter className="flex flex-col gap-3 bg-transparent py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    Select your favorite punchline above, then keep it private
                    or drop it into the public arena.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        !selectedCandidateId || loadingMode === "saving"
                      }
                      onClick={() => void handleSaveSelected("private")}
                    >
                      <Lock className="size-3.5" aria-hidden="true" />
                      Save Private
                    </Button>
                    <Button
                      type="button"
                      variant="flame"
                      size="sm"
                      disabled={
                        !selectedCandidateId || loadingMode === "saving"
                      }
                      onClick={() => void handleSaveSelected("public")}
                    >
                      {loadingMode === "saving" ? (
                        <Loader2
                          className="size-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Globe className="size-3.5" aria-hidden="true" />
                      )}
                      Publish Public
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            </FadeIn>
          ) : (
            <EmptyState
              icon={Flame}
              title="Ready to cook"
              description="Enter a short bio or personal quirk on the left, choose your roast style and heat level, and generate 3–5 custom roasts."
            />
          )}
        </div>
      </div>

      {/* Saved Roasts Vault */}
      {isAuthenticated && (
        <section className="space-y-4 border-t border-border pt-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Your Roast Vault
              </h2>
              <p className="text-xs text-muted-foreground">
                Saved private burns and public roasts from your sessions.
              </p>
            </div>
            <Badge variant="outline">{savedRoasts.length} saved</Badge>
          </div>

          {savedRoasts.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="No saved roasts yet"
              description="Pick your favorite result from any generated batch to store it privately or publish it publicly."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {savedRoasts.map((roast) => (
                <Card key={roast.id} className="bg-card/90">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="ember">{roast.angle}</Badge>
                        <Badge variant="outline" className="capitalize">
                          {roast.intensity}
                        </Badge>
                      </div>
                      <Badge
                        variant={
                          roast.visibility === "public" ? "amber" : "secondary"
                        }
                      >
                        {roast.visibility === "public" ? (
                          <Globe className="size-3" aria-hidden="true" />
                        ) : (
                          <Lock className="size-3" aria-hidden="true" />
                        )}
                        {roast.visibility}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-foreground">
                      &ldquo;{roast.content}&rdquo;
                    </p>
                  </CardContent>
                  <CardFooter className="justify-between bg-secondary/25">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => void handleCopy(roast.content)}
                    >
                      <Copy className="size-3" aria-hidden="true" />
                      Copy
                    </Button>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={busyRoastId === roast.id}
                        onClick={() => void handleToggleVisibility(roast)}
                      >
                        {roast.visibility === "public"
                          ? "Make Private"
                          : "Make Public"}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        disabled={busyRoastId === roast.id}
                        onClick={() => void handleDeleteRoast(roast.id)}
                        aria-label="Delete roast"
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
