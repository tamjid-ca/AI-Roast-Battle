import Link from "next/link";
import {
  ArrowRight,
  Award,
  Flame,
  Scale,
  ShieldAlert,
  Sparkles,
  Swords,
  ThumbsDown,
  Trophy,
  Users,
} from "lucide-react";
import { LandingPreview } from "@/components/features/landing/landing-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FadeIn, StaggerGroup, StaggerItem } from "@/components/ui/motion";

const FEATURE_CARDS = [
  {
    icon: Sparkles,
    badge: "AI Generator",
    title: "3–5 Punchlines Per Bio",
    description:
      "Feed your bio or hot-take prompt and get distinct comedic angles across Mild, Savage, Wholesome, or Dark styles — zero robotic boilerplate.",
  },
  {
    icon: Swords,
    badge: "1v1 Battles",
    title: "Challenge Friends or Randoms",
    description:
      "Lock in a head-to-head matchup, let AI deliver custom burns for both sides, and let the crowd decide the winner over a 24-hour vote window.",
  },
  {
    icon: Users,
    badge: "Public Arena",
    title: "Step Onto the Hot Seat",
    description:
      "Drop yourself in the public arena, take community heat, accept the loss with dignity, or fire back with a Revenge Roast.",
  },
];

const REACTION_RULES = [
  {
    icon: Flame,
    label: "Fire",
    points: "+10 pts",
    tone: "text-orange-400 border-orange-500/30 bg-orange-500/10",
    detail: "Certified damage. Pushes roasts up the arena and seasonal ranks.",
  },
  {
    icon: Scale,
    label: "Mid",
    points: "+2 pts",
    tone: "text-yellow-300 border-yellow-500/30 bg-yellow-500/10",
    detail: "Decent setup, polite chuckle, leaves room for a stronger comeback.",
  },
  {
    icon: ThumbsDown,
    label: "Trash",
    points: "-2 pts",
    tone: "text-zinc-300 border-white/15 bg-secondary",
    detail: "Weak delivery gets booed off stage without mercy.",
  },
];

const RANK_TIERS = [
  { name: "Kindling", title: "Fresh Meat", range: "0 – 99" },
  { name: "Spark", title: "Benchwarmer", range: "100 – 299" },
  { name: "Ember", title: "Heckler", range: "300 – 699" },
  { name: "Blaze", title: "Crowd Killer", range: "700 – 1,499" },
  { name: "Inferno", title: "Main Event", range: "1,500 – 2,999" },
  { name: "Apex Pyromaniac", title: "Untouchable", range: "3,000+" },
];

export default function LandingPage() {
  return (
    <div className="obsidian-surface">
      {/* Hero section */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-12 lg:pt-20 lg:pb-24">
        <FadeIn className="space-y-6 lg:col-span-6">
          <Badge variant="ember" className="px-3 py-1">
            <Flame className="size-3.5" aria-hidden="true" />
            Season 1 Foundation · Dark Arena
          </Badge>

          <h1 className="font-heading text-4xl leading-[1.08] font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
            Get Roasted by AI.{" "}
            <span className="flame-text-gradient">Settle It in the Arena.</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Turn your ego into sport. Generate razor-sharp AI burns, challenge
            friends to 1v1 roast battles, vote with Fire, Mid, or Trash, and
            climb seasonal leaderboards.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild variant="flame" size="lg">
              <Link href="/generate">
                <Sparkles className="size-4" aria-hidden="true" />
                Generate a Roast
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/arena">
                Enter the Arena
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-border pt-6 text-left">
            <div>
              <p className="font-mono text-lg font-bold text-foreground">3–5x</p>
              <p className="text-xs text-muted-foreground">
                Angles per AI batch
              </p>
            </div>
            <div>
              <p className="font-mono text-lg font-bold text-foreground">24h</p>
              <p className="text-xs text-muted-foreground">
                1v1 voting windows
              </p>
            </div>
            <div>
              <p className="font-mono text-lg font-bold text-foreground">6 Tiers</p>
              <p className="text-xs text-muted-foreground">
                Kindling to Apex
              </p>
            </div>
          </div>
        </FadeIn>

        <FadeIn delay={0.08} className="lg:col-span-6">
          <LandingPreview />
        </FadeIn>
      </section>

      {/* Core Arena Experiences */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Three ways to take or deal heat
            </h2>
            <p className="text-sm text-muted-foreground">
              Built as a competitive social arena, never a generic chatbot.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/battles">
              Browse Battles
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <StaggerGroup className="grid gap-5 md:grid-cols-3">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <StaggerItem key={card.title}>
                <Card className="h-full border-border bg-card/90 transition-colors hover:border-orange-500/30">
                  <CardHeader>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex size-9 items-center justify-center rounded-lg border border-orange-500/25 bg-orange-500/10 text-orange-400">
                        <Icon className="size-4.5" aria-hidden="true" />
                      </span>
                      <Badge variant="outline">{card.badge}</Badge>
                    </div>
                    <CardTitle>{card.title}</CardTitle>
                    <CardDescription className="pt-1 leading-relaxed">
                      {card.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </section>

      {/* Voting & Ranks */}
      <section className="border-y border-border bg-sidebar/70">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Badge variant="outline">
              <Trophy className="size-3 text-orange-400" aria-hidden="true" />
              Scoring & Ranks
            </Badge>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Every reaction moves the scoreboard
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Reactions are validated server-side with strict single-vote and
              anti-self-voting locks. Earn points from community votes and 1v1
              upsets to unlock titles and badges.
            </p>

            <div className="space-y-2.5 pt-2">
              {REACTION_RULES.map((rule) => {
                const Icon = rule.icon;
                return (
                  <div
                    key={rule.label}
                    className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5"
                  >
                    <span
                      className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border ${rule.tone}`}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {rule.label}
                        </span>
                        <span className="font-mono text-xs font-medium text-orange-300">
                          {rule.points}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {rule.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <Card className="h-full border-border bg-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Award className="size-4 text-orange-400" aria-hidden="true" />
                    Rank Progression Ladder
                  </CardTitle>
                  <Badge variant="ember">All-Time & Seasonal</Badge>
                </div>
                <CardDescription>
                  Climb six competitive tiers from Fresh Meat to Untouchable.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {RANK_TIERS.map((tier, idx) => (
                  <div
                    key={tier.name}
                    className="flex items-center justify-between rounded-lg border border-border bg-secondary/45 px-3.5 py-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-foreground">
                        {idx + 1}. {tier.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Title: &ldquo;{tier.title}&rdquo;
                      </p>
                    </div>
                    <span className="font-mono text-xs text-orange-300">
                      {tier.range}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Safety & Final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <Card className="border-orange-500/25 bg-gradient-to-br from-card via-card to-orange-950/20">
          <CardContent className="flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-orange-300">
                <ShieldAlert className="size-4" aria-hidden="true" />
                Playful Toxicity, Real Moderation
              </div>
              <h2 className="font-heading text-2xl font-bold text-foreground">
                Ready to see how long your ego lasts?
              </h2>
              <p className="text-sm text-muted-foreground">
                No hate speech, no doxxing, no unmoderated harassment — just
                clever roasts, fair voting, and brag-worthy wins.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="flame" size="lg">
                <Link href="/sign-up">Create Your Profile</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/leaderboard">View Leaderboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
