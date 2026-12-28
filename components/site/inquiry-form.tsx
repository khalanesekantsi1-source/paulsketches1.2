"use client";

import { FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { contact } from "@/components/site/nav";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type InquiryFormProps = {
  artworkId: string;
  artistId: string | null;
  title: string;
  artistName: string;
  /** Lets the visitor say they want to buy it. */
  forSale: boolean;
  /** One column, for narrow panels. */
  narrow?: boolean;
  onSent?: () => void;
};

export function InquiryForm({ artworkId, artistId, title, artistName, forSale, narrow = false, onSent }: InquiryFormProps) {
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const db = createClient();
    if (!db) {
      toast.error("Enquiries can’t be sent right now", { description: `Please email ${contact.email} instead.` });
      return;
    }

    setBusy(true);
    const { error } = await db.from("inquiries").insert({
      kind: "artwork",
      artwork_id: artworkId,
      artist_id: artistId,
      name: String(data.get("name")),
      email: String(data.get("email")),
      message: String(data.get("message") || ""),
      details: data.get("buy") ? { wants_to_buy: "yes" } : {},
      state: "new",
    });
    setBusy(false);

    if (error) {
      toast.error("Your enquiry wasn’t sent", { description: `Please try again, or email ${contact.email}.` });
      return;
    }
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
