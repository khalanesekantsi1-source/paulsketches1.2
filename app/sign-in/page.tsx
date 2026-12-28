"use client";

import { FormEvent, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const RESEND_COOLDOWN_SECONDS = 60;

function friendlyAuthMessage(message: string) {
  const normalized = message.toLowerCase();
  if (
    normalized.includes("over_email_send_rate_limit") ||
    normalized.includes("email rate limit") ||
    normalized.includes("over_request_rate_limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("429")
  ) {
    return "The email service has reached its temporary sending limit. Please wait before trying again. If you already received a confirmation link, use that link instead.";
  }
  return message;
}

export default function SignInPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  async function resendConfirmation() {
    if (busy || resendCooldown > 0 || !email) return;
    setBusy(true);
    setMessage("");

    try {
      const supabase = createClient();
      if (!supabase) {
        setMessage("Connect your Supabase project to enable artist accounts.");
        return;
      }

      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      // Apply a short local cooldown after every attempt so repeated clicks
      // do not keep hitting Supabase's email endpoint.
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      if (error) {
        setMessage(friendlyAuthMessage(error.message));
      } else {
        setMessage("If this address has an account awaiting confirmation, a confirmation email has been requested. Check your inbox and spam folder.");
      }
    } catch {
      setMessage("We couldn't request a confirmation email just now. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");

    try {
      const supabase = createClient();
      if (!supabase) {
        setMessage("Connect your Supabase project to enable artist accounts. Add the two NEXT_PUBLIC_SUPABASE values in Vercel.");
        return;
      }

      // Keep password sign-in separate from registration: signing in must
      // never trigger a confirmation-email send.
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setMessage(friendlyAuthMessage(error.message));
        } else {
          window.location.href = "/studio";
        }
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setMessage(friendlyAuthMessage(error.message));
      } else if (!data.session) {
        setMessage("Account registration was received. Check your email for the confirmation link before signing in. If no email arrives, wait a while before requesting another.");
      } else {
        window.location.href = "/studio";
      }
    } catch {
      setMessage("Something went wrong while contacting the sign-in service. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  const signin = mode === "signin";

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-12 sm:px-8 md:py-20 lg:grid-cols-[1fr_440px] lg:items-center">
      <div className="max-w-lg">
        <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
          {signin ? "Welcome back" : "Make a space for your work"}
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
          {signin
            ? "Sign in to manage your artworks, your artist profile and the enquiries people send you."
            : "Create an account for your visual art or craft practice. The gallery reviews every new profile before it goes public."}
        </p>
        <ul className="mt-8 hidden space-y-3 text-sm text-muted-foreground lg:block">
          <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ochre" aria-hidden="true" />Show your work in the 3D gallery and the collection</li>
          <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ochre" aria-hidden="true" />Receive enquiries from buyers directly</li>
          <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ochre" aria-hidden="true" />Your email address is never shown publicly</li>
        </ul>
      </div>

      <div className="rounded-2xl border bg-card p-6 shadow-[0_18px_50px_#29251d0f] sm:p-8">
        <Tabs
          value={mode}
          onValueChange={(value) => {
            setMode(value as "signin" | "signup");
            setMessage("");
          }}
        >
          <TabsList className="mb-6 grid h-10 w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Create account</TabsTrigger>
          </TabsList>
        </Tabs>

        <form onSubmit={submit}>
          <FieldGroup>
            {!signin && (
              <Field>
                <FieldLabel htmlFor="name">Artist or studio name</FieldLabel>
                <Input
                  id="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={2}
                  autoComplete="name"
                  className="h-10"
                />
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="email">Email address</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="h-10"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete={signin ? "current-password" : "new-password"}
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="h-10"
              />
              {!signin && <FieldDescription>At least 8 characters.</FieldDescription>}
            </Field>

            {message && (
              <p className="rounded-lg border bg-paper px-4 py-3 text-sm leading-relaxed" role="status">
                {message}
              </p>
            )}

            <Button type="submit" size="lg" disabled={busy} className="w-full">
              {busy ? "Please wait…" : signin ? "Sign in" : "Create account"}
            </Button>

            {!signin && (
              <Button
                type="button"
                variant="link"
                disabled={busy || !email || resendCooldown > 0}
                onClick={resendConfirmation}
                className="self-center"
              >
                {resendCooldown > 0 ? `Resend available in ${resendCooldown}s` : "Resend confirmation email"}
              </Button>
            )}
          </FieldGroup>
        </form>
      </div>
    </div>
  );
}
