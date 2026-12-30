"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { authMessage, cleanCode, type Step } from "@/lib/auth/steps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const WAIT_SECONDS = 60;
const SHORTEST_PASSWORD = 8;

const COPY: Record<Step, { title: string; intro: string; action: string }> = {
  signin: { title: "Welcome back", intro: "Sign in to manage your artworks, your artist profile and the enquiries people send you.", action: "Sign in" },
  signup: {
    title: "Make a space for your work",
    intro: "Create an account for your visual art or craft practice. The gallery reviews every new profile before it goes public.",
    action: "Create account",
  },
  confirm: { title: "Check your email", intro: "One last step. The code shows us that the address is yours.", action: "Confirm and sign in" },
  forgot: { title: "Forgot your password?", intro: "Tell us your email address, and we’ll send you a code to choose a new one.", action: "Send the code" },
  reset: { title: "Choose a new password", intro: "The code shows us that the account is yours. Any other device you were signed in on is signed out.", action: "Save and sign in" },
};

export default function SignInPage() {
  const [step, setStep] = useState<Step>("signin");
  /** Where "Use a different email" leads back to. */
  const [cameFrom, setCameFrom] = useState<Step>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    // Not when a tab was chosen, because the arrow keys move between the tabs.
    if (moveFocus.current) form.current?.querySelector("input")?.focus();
    moveFocus.current = false;
  }, [step]);

  function go(next: Step) {
    moveFocus.current = true;
    setStep(next);
    setCode("");
    setProblem("");
    setNote("");
  }

  function askForCode(next: "confirm" | "reset") {
    setCameFrom(step);
    setWait(WAIT_SECONDS);
    go(next);
  }

  const enter = () => window.location.assign("/studio");

  /** Each step answers with what went wrong, if anything. */
  async function act(): Promise<{ code?: string; status?: number } | null> {
    if (step === "signin") {
      const { error } = await authClient.signIn.email({ email, password });
      if (error?.code === "EMAIL_NOT_VERIFIED") {
        // Confirming sets the password again, and older accounts may have one that's too short by now.
        askForCode(password.length < SHORTEST_PASSWORD ? "reset" : "confirm");
        return null;
      }
      if (!error) enter();
      return error;
    }
    if (step === "signup") {
      const { error } = await authClient.signUp.email({ name, email, password });
      if (!error) askForCode("confirm");
      return error;
    }
    if (step === "forgot") {
      const { error } = await authClient.emailOtp.requestPasswordReset({ email });
      if (!error) {
        setPassword("");
        askForCode("reset");
      }
      return error;
    }
    // Confirming sets the password too, to the one just typed (see lib/auth/auth.ts).
    const { error } = await authClient.emailOtp.resetPassword({ email, otp: code, password });
    if (error) return error;
    const signedIn = await authClient.signIn.email({ email, password });
    if (signedIn.error) go("signin");
    else enter();
    return signedIn.error;
  }

  async function run(work: () => Promise<{ code?: string; status?: number } | null>) {
    if (busy) return;
    setBusy(true);
    setProblem("");
    setNote("");
    try {
      const error = await work();
      if (error) setProblem(authMessage(error));
    } catch {
      setProblem(authMessage({}));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(act);
  }

  const sendAgain = () =>
    run(async () => {
      const { error } = await authClient.emailOtp.requestPasswordReset({ email });
      if (error) return error;
      setWait(WAIT_SECONDS);
      setCode("");
      setNote("We sent a new code. The one before no longer works.");
      return null;
    });

  const { title, intro, action } = COPY[step];
  const isTab = step === "signin" || step === "signup";
  const hasCode = step === "confirm" || step === "reset";

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-12 sm:px-8 md:py-20 lg:grid-cols-[1fr_440px] lg:items-center">
      <div className="max-w-lg">
        <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">{title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{intro}</p>
        {isTab && (
          <ul className="mt-8 hidden space-y-3 text-sm text-muted-foreground lg:block">
            <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ochre" aria-hidden="true" />Show your work in the 3D gallery and the collection</li>
            <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ochre" aria-hidden="true" />Receive enquiries from buyers directly</li>
            <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ochre" aria-hidden="true" />Your email address is never shown publicly</li>
          </ul>
        )}
      </div>

      <div className="rounded-2xl border bg-card p-6 shadow-[0_18px_50px_#29251d0f] sm:p-8">
        {isTab && (
          <Tabs
            value={step}
            onValueChange={(value) => {
              setStep(value as Step);
              setProblem("");
            }}
          >
            <TabsList className="mb-6 grid h-10 w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        <form ref={form} onSubmit={submit}>
          <FieldGroup>
            {hasCode && (
              <p className="leading-relaxed wrap-anywhere">
                We sent a code to <strong className="font-medium">{email}</strong>. It works for 10 minutes.
              </p>
            )}

            {step === "signup" && (
              <Field>
                <FieldLabel htmlFor="name">Artist or studio name</FieldLabel>
                <Input id="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} autoComplete="name" className="h-10" />
              </Field>
            )}

            {!hasCode && (
              <Field>
                <FieldLabel htmlFor="email">Email address</FieldLabel>
                <Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value.trim())} required className="h-10" />
              </Field>
            )}

            {hasCode && (
              <Field>
                <FieldLabel htmlFor="code">6-digit code</FieldLabel>
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(cleanCode(event.target.value))}
                  required
                  pattern="\d{6}"
                  title="The 6 digits from our email"
                  aria-invalid={Boolean(problem)}
                  className="h-12 font-mono text-xl tracking-[0.3em] md:text-xl"
                />
                <FieldDescription>Nothing yet? Look in your spam folder too.</FieldDescription>
              </Field>
            )}

            {(isTab || step === "reset") && (
              <Field>
                <FieldLabel htmlFor="password">{step === "reset" ? "New password" : "Password"}</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete={step === "signin" ? "current-password" : "new-password"}
                  minLength={step === "signin" ? undefined : SHORTEST_PASSWORD}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  className="h-10"
                />
                {step !== "signin" && <FieldDescription>At least 8 characters.</FieldDescription>}
              </Field>
            )}

            {problem && <FieldError className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 leading-relaxed">{problem}</FieldError>}
            <p role="status" className={note ? "text-sm text-muted-foreground" : "sr-only"}>{note}</p>

            <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? "Please wait…" : action}</Button>

            {step === "signin" && <Button type="button" variant="link" onClick={() => go("forgot")} className="self-center">Forgot password?</Button>}
            {step === "forgot" && <Button type="button" variant="link" onClick={() => go("signin")} className="self-center">Back to sign in</Button>}
            {hasCode && (
              <div className="flex flex-wrap justify-center gap-x-6">
                <Button type="button" variant="link" disabled={busy || wait > 0} onClick={sendAgain} className="px-0">
                  {wait > 0 ? `Send a new code in ${wait} s` : "Send a new code"}
                </Button>
                <Button type="button" variant="link" disabled={busy} onClick={() => go(cameFrom)} className="px-0">Use a different email</Button>
              </div>
            )}
          </FieldGroup>
        </form>
      </div>
    </div>
  );
}
