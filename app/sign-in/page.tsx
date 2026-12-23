"use client";

import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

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

  return (
    <section className="page-shell">
      <div className="form-card">
        <div className="section-kicker">Basotho artist access</div>
        <h1>{mode === "signin" ? "Welcome back." : "Make a space for your work."}</h1>
        <p>
          {mode === "signin"
            ? "Sign in to manage your artworks, artist profile and enquiries."
            : "Create an account for your visual art or craft practice. Public profiles and artworks require gallery admin approval."}
        </p>

        <form onSubmit={submit}>
          {mode === "signup" && (
            <div className="form-field">
              <label htmlFor="name">Artist or studio name</label>
              <input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                minLength={2}
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {message && <p className="form-message" role="status">{message}</p>}

          <button className="button form-submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in ↗" : "Create account ↗"}
          </button>

          {mode === "signup" && (
            <button
              type="button"
              className="text-link"
              disabled={busy || !email || resendCooldown > 0}
              onClick={resendConfirmation}
            >
              {resendCooldown > 0
                ? `Try resend again in ${resendCooldown}s`
                : "Resend confirmation email"}
            </button>
          )}
        </form>

        <p>
          {mode === "signin" ? "New to Paulssketches?" : "Already have an account?"}{" "}
          <button
            type="button"
            className="text-link"
            style={{ background: "none", border: 0, cursor: "pointer" }}
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setMessage("");
            }}
          >
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
        <p className="mono">For Basotho artists and craftspeople across disciplines. Your email stays private.</p>
      </div>
    </section>
  );
}
