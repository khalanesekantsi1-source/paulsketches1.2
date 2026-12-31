"use client";

import { FormEvent } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

type TurnDownProps = { open: boolean; title: string; children: React.ReactNode; action?: string; isBusy: boolean; onConfirm: (note: string) => void; onClose: () => void };

/** Asks why, because the artist will read it. */
export function TurnDown({ open, title, children, action = "Turn down", isBusy, onConfirm, onClose }: TurnDownProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note")).trim();
    if (note) onConfirm(note);
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !isBusy && onClose()}>
      <AlertDialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{children}</AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor="review-note">Note to the artist</FieldLabel>
            <Textarea id="review-note" name="note" required maxLength={500} rows={3} />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={isBusy}>Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={isBusy}>{action}</Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** What was said the last time something was turned down. */
export function EarlierNote({ label = "Your note: ", children }: { label?: string; children: React.ReactNode }) {
  return <p className="mt-4 rounded-lg bg-ochre/10 px-4 py-3 text-sm whitespace-pre-line wrap-anywhere"><span className="text-muted-foreground">{label}</span>{children}</p>;
}
