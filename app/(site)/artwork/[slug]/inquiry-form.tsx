"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

type Props = { artworkId: string; artistId: string | null; title: string; artistName: string };

export default function InquiryForm({ artworkId, artistId, title, artistName }: Props) {
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const db = createClient();
    if (!db) {
      toast.error("Enquiries can’t be sent right now", { description: "Please email hello@paulsketches.co.ls instead." });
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
      state: "new",
    });
    setBusy(false);

    if (error) {
      toast.error("Your enquiry wasn’t sent", { description: error.message });
      return;
    }
    form.reset();
    toast.success("Enquiry sent", { description: `${artistName} will reply to the email you gave.` });
  }

  return (
    <form onSubmit={submit}>
      <h2 className="text-3xl">Ask about this piece</h2>
      <p className="mt-2 text-sm text-muted-foreground">Your message goes to {artistName} and the gallery.</p>
      <FieldGroup className="mt-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="inquiry-name">Your name</FieldLabel>
            <Input id="inquiry-name" name="name" required maxLength={100} autoComplete="name" className="h-10 bg-card" />
          </Field>
          <Field>
            <FieldLabel htmlFor="inquiry-email">Email</FieldLabel>
            <Input id="inquiry-email" name="email" type="email" required maxLength={254} autoComplete="email" className="h-10 bg-card" />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="inquiry-message">Message</FieldLabel>
          <Textarea
            id="inquiry-message"
            name="message"
            rows={4}
            maxLength={2000}
            placeholder={`I’m interested in “${title}”…`}
            className="bg-card"
          />
        </Field>
        <Button type="submit" size="lg" disabled={busy} className="self-start">
          {busy ? "Sending…" : "Send enquiry"}
        </Button>
      </FieldGroup>
    </form>
  );
}
