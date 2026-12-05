import Link from "next/link";
import { Lock } from "lucide-react";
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
import { StatusBanner } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AuthPhaseShellProps {
  mode: "sign-in" | "sign-up";
}

/** Phase 1 dark auth shell preview; wired to Auth.js + MongoDB in Phase 2. */
export function AuthPhaseShell({ mode }: AuthPhaseShellProps) {
  const isSignUp = mode === "sign-up";

  return (
    <Card className="w-full max-w-md border-border bg-card shadow-2xl shadow-black/60">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <Badge variant="ember">Phase 2 · Auth.js + MongoDB</Badge>
          <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
        </div>
        <CardTitle className="text-xl">
          {isSignUp ? "Create your roaster handle" : "Sign in to AI Roast Battle"}
        </CardTitle>
        <CardDescription>
          {isSignUp
            ? "Registration, password hashing, and profile creation activate in Phase 2."
            : "Credentials and MongoDB session authentication activate in Phase 2."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <StatusBanner
          variant="info"
          title="Auth backend scheduled for Phase 2"
          description="Form inputs below validate the Phase 1 dark design system; account submission is intentionally disabled until MongoDB and Auth.js are configured."
        />

        {isSignUp && (
          <div className="space-y-1.5">
            <Label htmlFor="preview-username">Username</Label>
            <Input
              id="preview-username"
              placeholder="ember_lord"
              disabled
              aria-describedby="auth-phase-note"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="preview-email">Email</Label>
          <Input
            id="preview-email"
            type="email"
            placeholder="you@example.com"
            disabled
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="preview-password">Password</Label>
          <Input
            id="preview-password"
            type="password"
            placeholder="Minimum 8 characters"
            disabled
          />
        </div>

        <p id="auth-phase-note" className="sr-only">
          Authentication endpoints will be added in Phase 2.
        </p>

        <Button type="button" variant="flame" className="w-full" disabled>
          {isSignUp ? "Create Account (Phase 2)" : "Sign In (Phase 2)"}
        </Button>
      </CardContent>

      <CardFooter className="justify-center bg-secondary/30 text-xs text-muted-foreground">
        {isSignUp ? (
          <span>
            Already registered?{" "}
            <Link
              href="/sign-in"
              className="font-medium text-orange-400 hover:underline"
            >
              Sign in
            </Link>
          </span>
        ) : (
          <span>
            New challenger?{" "}
            <Link
              href="/sign-up"
              className="font-medium text-orange-400 hover:underline"
            >
              Create an account
            </Link>
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
