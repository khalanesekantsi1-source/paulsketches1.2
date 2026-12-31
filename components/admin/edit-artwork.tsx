"use client";

import { FormEvent } from "react";
import { editArtwork } from "@/app/actions/admin";
import { Choice, type Option } from "@/components/site/choice";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { artForms, statuses } from "@/lib/artwork";
import type { ArtworkDetails } from "@/lib/artwork-details";
import { useSave } from "./use-save";

export type EditableWork = Omit<ArtworkDetails, "artist_credit" | "medium"> & {
  id: string;
  artist_credit: string | null;
  medium: string | null;
  status: string;
  credited_profile_id: string | null;
};

const numberIn = (value: FormDataEntryValue | null) => (value ? Number(value) : null);

type EditArtworkProps = { work: EditableWork | null; open: boolean; profiles: Option[]; onClose: () => void };

/** Corrects the details of a piece that is on show. Everything typed stays when saving fails. */
export function EditArtwork({ work, open, profiles, onClose }: EditArtworkProps) {
  const { save, isBusy, isSaving } = useSave();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!work) return;
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const status = get("status");
    const saved = await save({
      key: work.id,
      ask: () =>
        editArtwork({
          id: work.id,
          title: get("title"),
          artist_credit: get("artist_credit"),
          category: get("category"),
          medium: get("medium"),
          description: get("description"),
          width_cm: numberIn(form.get("width_cm")),
          height_cm: numberIn(form.get("height_cm")),
          price_amount: numberIn(form.get("price_amount")),
          profileId: get("profile") || null,
          status: status === work.status ? null : status,
        }),
      done: `“${get("title")}” is updated`,
      failed: "Your changes weren’t saved",
    });
    if (saved) onClose();
  }

  return (
    <Sheet open={open} disablePointerDismissal onOpenChange={(next) => !next && !isBusy && onClose()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {work && (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="border-b pr-14">
              <SheetTitle className="text-xl font-normal wrap-anywhere">Edit “{work.title}”</SheetTitle>
              <SheetDescription>Visitors see your changes straight away. Its picture, frame and web address stay the same.</SheetDescription>
            </SheetHeader>
            <FieldGroup className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              <Field>
                <FieldLabel htmlFor="edit-title">Title</FieldLabel>
                <Input id="edit-title" name="title" defaultValue={work.title} required maxLength={120} className="h-10" />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-credit">Artist or studio name</FieldLabel>
                <Input id="edit-credit" name="artist_credit" defaultValue={work.artist_credit ?? ""} required maxLength={120} className="h-10" />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-profile">Artist profile</FieldLabel>
                <Choice id="edit-profile" name="profile" defaultValue={work.credited_profile_id ?? ""} options={profiles} className="w-full data-[size=default]:h-10" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="edit-category">Art form</FieldLabel>
                  <Choice
                    id="edit-category"
                    name="category"
                    defaultValue={artForms.includes(work.category) ? work.category : undefined}
                    options={artForms}
                    placeholder="Choose an art form"
                    className="w-full data-[size=default]:h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="edit-medium">Material or medium</FieldLabel>
                  <Input id="edit-medium" name="medium" defaultValue={work.medium ?? ""} maxLength={200} className="h-10" />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="edit-width">Width (cm)</FieldLabel>
                  <Input id="edit-width" name="width_cm" type="number" min="1" max="1000" step="any" defaultValue={work.width_cm ?? ""} className="h-10" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="edit-height">Height (cm)</FieldLabel>
                  <Input id="edit-height" name="height_cm" type="number" min="1" max="1000" step="any" defaultValue={work.height_cm ?? ""} className="h-10" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="edit-price">Price (LSL)</FieldLabel>
                  <Input id="edit-price" name="price_amount" type="number" min="0" step="any" defaultValue={work.price_amount ?? ""} className="h-10" />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="edit-status">Status</FieldLabel>
                <Choice id="edit-status" name="status" defaultValue={work.status} options={statuses} className="w-full data-[size=default]:h-10" />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-description">About this work</FieldLabel>
                <Textarea id="edit-description" name="description" defaultValue={work.description} rows={6} maxLength={5000} />
              </Field>
            </FieldGroup>
            <SheetFooter className="mt-0 border-t sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" size="lg" disabled={isBusy} onClick={onClose}>Cancel</Button>
              <Button type="submit" size="lg" disabled={isBusy}>{isSaving(work.id) ? "Saving…" : "Save changes"}</Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
