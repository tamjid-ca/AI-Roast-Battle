import Link from "next/link";
import { ArrowRight, Crown, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { EnrichedRoastDTO } from "@/services/arena.service";

interface DailyRoastSpotlightProps {
  roast: EnrichedRoastDTO | null;
}

/** Featured Daily Roast of the Day banner displayed above Arena feeds. */
export function DailyRoastSpotlight({ roast }: DailyRoastSpotlightProps) {
  if (!roast) return null;

  return (
    <Card className="border-orange-500/40 bg-gradient-to-r from-orange-500/15 via-zinc-950 to-red-600/15 shadow-[0_0_28px_-10px_rgba(249,115,22,0.45)]">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base text-orange-200">
            <Crown className="size-4 text-orange-400" aria-hidden="true" />
            Daily Roast of the Day
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="ember">{roast.angle}</Badge>
            <Badge variant="outline" className="font-mono text-orange-300">
              <Flame className="mr-1 size-3" aria-hidden="true" />
              Score {roast.score}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-1.5">
        <p className="font-heading text-base leading-relaxed font-medium text-white">
          &ldquo;{roast.content}&rdquo;
        </p>
        <p className="text-xs text-zinc-400">
          By{" "}
          <Link
            href={`/u/${roast.author?.username ?? ""}`}
            className="font-mono text-orange-300 hover:underline"
          >
            @{roast.author?.username ?? "roaster"}
          </Link>
          {roast.subject && roast.subjectUserId !== roast.authorId
            ? ` · Roasting @${roast.subject.username}`
            : ""}
        </p>
      </CardContent>

      <CardFooter className="border-t border-white/10 pt-3">
        <Button
          asChild
          variant="ghost"
          size="xs"
          className="ml-auto gap-1 text-orange-300 hover:text-orange-200"
        >
          <Link href={`/roasts/${roast.id}`}>
            View Featured Roast
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
