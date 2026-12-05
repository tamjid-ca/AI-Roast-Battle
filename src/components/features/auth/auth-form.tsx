"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Flame, Loader2 } from "lucide-react";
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
import { useToast } from "@/components/ui/toast";

interface AuthFormProps {
  mode: "sign-in" | "sign-up";
}

function getSafeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/profile";
  }
  return raw;
}

/** Live authentication form wired to Auth.js v5 and /api/auth/register. */
export function AuthForm({ mode }: AuthFormProps) {
  const isSignUp = mode === "sign-up";
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      if (isSignUp) {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            username,
            displayName: displayName.trim() || undefined,
            password,
          }),
        });

        const payload = (await res.json()) as {
          error?: {
            message?: string;
            details?: { fieldErrors?: Record<string, string[]> };
          };
        };

        if (!res.ok) {
          const fieldErrors = payload.error?.details?.fieldErrors;
          const firstFieldError = fieldErrors
            ? Object.values(fieldErrors).flat()[0]
            : undefined;
          setErrorMessage(
            firstFieldError ||
              payload.error?.message ||
              "Could not create account"
          );
          return;
        }

        const loginRes = await signIn("credentials", {
          identifier: email,
          password,
          redirect: false,
        });

        if (loginRes?.error) {
          setErrorMessage(
            "Account created, but automatic sign-in failed. Please sign in manually."
          );
          router.push("/sign-in");
          return;
        }

        toast({
          title: "Welcome to the Arena",
          description: "Your roaster profile is ready.",
          variant: "success",
        });
        router.push("/profile");
        router.refresh();
        return;
      }

      const loginRes = await signIn("credentials", {
        identifier,
        password,
        redirect: false,
      });

      if (!loginRes || loginRes.error) {
        setErrorMessage("Invalid email/username or password.");
        return;
      }

      toast({
        title: "Signed in",
        description: "Back in the heat.",
        variant: "success",
      });
      router.push(callbackUrl);
      router.refresh();
    } catch {
      setErrorMessage("Network error while authenticating. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md border-border bg-card shadow-2xl shadow-black/60">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <Badge variant="ember">
            <Flame className="size-3" aria-hidden="true" />
            {isSignUp ? "New Challenger" : "Arena Access"}
          </Badge>
        </div>
        <CardTitle className="text-xl">
          {isSignUp ? "Create your roaster handle" : "Sign in to AI Roast Battle"}
        </CardTitle>
        <CardDescription>
          {isSignUp
            ? "Claim your handle, track battle stats, and join the leaderboard."
            : "Sign in with your email or username."}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <StatusBanner variant="error" title={errorMessage} />
          )}

          {isSignUp ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="signup-email">Email</Label>
                <Input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="signup-username">Username</Label>
                <Input
                  id="signup-username"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={24}
                  pattern="^[a-zA-Z0-9_]+$"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ember_lord"
                />
                <p className="text-[11px] text-muted-foreground">
                  3–24 characters: letters, numbers, underscores.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="signup-display-name">
                  Display Name (optional)
                </Label>
                <Input
                  id="signup-display-name"
                  type="text"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ember Lord"
                />
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="signin-identifier">Email or Username</Label>
              <Input
                id="signin-identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or ember_lord"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-password">Password</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              required
              minLength={isSignUp ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                isSignUp ? "8+ chars, letters & numbers" : "Your password"
              }
            />
          </div>

          <Button
            type="submit"
            variant="flame"
            className="w-full"
            disabled={submitting}
          >
            {submitting && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            {isSignUp ? "Create Account" : "Sign In"}
          </Button>
        </form>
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
