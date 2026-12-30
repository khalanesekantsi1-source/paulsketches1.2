"use client";

import { FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { sendEnquiry } from "@/app/actions/enquiries";
import { contact } from "@/components/site/nav";
import { ask } from "@/lib/ask";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type InquiryFormProps = {
  artworkId: string;
  title: string;
  artistName: string;
  /** Lets the visitor say they want to buy it. */
  forSale: boolean;
  /** One column, for narrow panels. */
  narrow?: boolean;
  onSent?: () => void;
};

export function InquiryForm({ artworkId, title, artistName, forSale, narrow = false, onSent }: InquiryFormProps) {
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    const answer = await ask(
      sendEnquiry({
        kind: "artwork",
        artworkId,
        name: String(data.get("name")),
        email: String(data.get("email")),
        message: String(data.get("message") || ""),
        wantsToBuy: data.has("buy"),
      }),
    );
    setBusy(false);
    if (!answer.ok) return void toast.error("Your enquiry wasn’t sent", { description: `${answer.error} You can also email ${contact.email}.` });
    form.reset();
    toast.success("Enquiry sent", { description: `${artistName} will reply to the email you gave.` });
    onSent?.();
  }

  return (
    <form onSubmit={submit}>
      <h2 className={narrow ? "text-2xl" : "text-3xl"}>Ask about this piece</h2>
      <p className="mt-2 text-sm text-muted-foreground">Your message goes to {artistName} and the gallery.</p>
      <FieldGroup className="mt-6">
        <div className={cn("grid gap-4", !narrow && "sm:grid-cols-2")}>
          <Field>
            <FieldLabel htmlFor={id + "name"}>Your name</FieldLabel>
            <Input id={id + "name"} name="name" required maxLength={100} autoComplete="name" className="h-11 bg-card" />
          </Field>
          <Field>
            <FieldLabel htmlFor={id + "email"}>Email</FieldLabel>
            <Input id={id + "email"} name="email" type="email" required maxLength={254} autoComplete="email" className="h-11 bg-card" />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor={id + "message"}>Message</FieldLabel>
          <Textarea
            id={id + "message"}
            name="message"
            rows={4}
            maxLength={2000}
            placeholder={`I’m interested in “${title}”…`}
            className="bg-card"
          />
        </Field>
        {forSale && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" name="buy" className="size-5 accent-foreground" />
            I’d like to buy this
          </label>
        )}
        <Button type="submit" size="lg" disabled={busy} className="self-start">
          {busy ? "Sending…" : "Send enquiry"}
        </Button>
      </FieldGroup>
    </form>
  );
}
