"use client";

import { FormEvent, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { contact } from "@/components/site/nav";
import { SketchPad, type Sketch } from "@/components/site/sketch-pad";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { artForms } from "@/lib/artwork";
import { createClient } from "@/lib/supabase/client";

const MOST_BYTES = 5 * 1024 * 1024;
const SIZES = ["A4, 21 × 30 cm", "A3, 30 × 42 cm", "A2, 42 × 59 cm", "Larger", "Not sure yet"];

type Client = NonNullable<ReturnType<typeof createClient>>;

async function upload(db: Client, picture: Blob): Promise<string | null> {
  const path = `incoming/${crypto.randomUUID()}.${picture.type.split("/")[1] ?? "jpg"}`;
  const { error } = await db.storage.from("references").upload(path, picture, { contentType: picture.type });
  return error ? null : path;
}

function CommissionForm({ onSent }: { onSent: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<"photo too big" | "upload failed" | null>(null);
  const sketch = useRef<Sketch>(null);
  const id = useId();
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  async function send(form: HTMLFormElement, withPictures: boolean) {
    const data = new FormData(form);
    const db = createClient();
    if (!db) {
      toast.error("Requests can’t be sent right now", { description: `Please email ${contact.email} instead.` });
      return;
    }
    const photo = data.get("photo");
    const chosen = photo instanceof File && photo.size > 0 ? photo : null;
    if (withPictures && chosen && chosen.size > MOST_BYTES) {
      setProblem("photo too big");
      return;
    }

    setBusy(true);
    setProblem(null);
    const files: string[] = [];
    if (withPictures) {
      const pictures = [await sketch.current?.picture(), chosen].filter((picture): picture is Blob => Boolean(picture));
      const paths = await Promise.all(pictures.map((picture) => upload(db, picture)));
      if (paths.includes(null)) {
        setBusy(false);
        setProblem("upload failed");
        return;
      }
      files.push(...(paths as string[]));
    }
    const { error } = await db.from("inquiries").insert({
      kind: "commission",
      name: String(data.get("name")),
      email: String(data.get("email")),
      message: String(data.get("message") || ""),
      details: {
        art_form: String(data.get("artForm")),
        size: String(data.get("size")),
        ...(data.get("deadline") ? { needed_by: String(data.get("deadline")) } : {}),
        ...(files.length ? { files } : {}),
      },
      state: "new",
    });
    setBusy(false);
    if (error) {
      toast.error("Your request wasn’t sent", { description: `Please try again, or email ${contact.email}.` });
      return;
    }
    toast.success("Request sent", { description: "We’ll reply to the email you gave." });
    onSent();
  }

  return (
    <form
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        send(event.currentTarget, true);
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={id + "message"}>What would you like made?</FieldLabel>
          <Textarea id={id + "message"} name="message" required rows={4} maxLength={2000} className="bg-card" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={id + "form"}>Art form</FieldLabel>
            <NativeSelect id={id + "form"} name="artForm" className="h-11 w-full bg-card">
              {artForms.map((name) => <NativeSelectOption key={name} value={name}>{name}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor={id + "size"}>Size</FieldLabel>
            <NativeSelect id={id + "size"} name="size" className="h-11 w-full bg-card">
              {SIZES.map((name) => <NativeSelectOption key={name} value={name}>{name}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor={id + "deadline"}>Needed by (optional)</FieldLabel>
          <Input id={id + "deadline"} name="deadline" type="date" min={today} className="h-11 bg-card" />
        </Field>
        <Field>
          <FieldLabel>Sketch your idea (optional)</FieldLabel>
          <SketchPad ref={sketch} />
        </Field>
        <Field>
          <FieldLabel htmlFor={id + "photo"}>Reference photo, up to 5 MB (optional)</FieldLabel>
          <Input
            id={id + "photo"}
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            className="h-11 bg-card file:mr-3 file:h-full"
            aria-invalid={problem === "photo too big"}
            onChange={() => setProblem(null)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={id + "name"}>Your name</FieldLabel>
            <Input id={id + "name"} name="name" required maxLength={100} autoComplete="name" className="h-11 bg-card" />
          </Field>
          <Field>
            <FieldLabel htmlFor={id + "email"}>Email</FieldLabel>
            <Input id={id + "email"} name="email" type="email" required maxLength={254} autoComplete="email" className="h-11 bg-card" />
          </Field>
        </div>
        {problem && (
          <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <p>
              {problem === "photo too big"
                ? "That photo is larger than 5 MB. Choose a smaller one, or send your request without pictures."
                : "Your pictures didn’t upload. Try again, or send your request without them."}
            </p>
            <Button type="button" variant="outline" className="mt-3 h-11" disabled={busy}
              onClick={(event) => {
                const { form } = event.currentTarget;
                if (form?.reportValidity()) send(form, false);
              }}
            >
              Send without pictures
            </Button>
          </div>
        )}
        <Button type="submit" size="lg" disabled={busy} className="self-start">
          {busy ? "Sending…" : "Send request"}
        </Button>
      </FieldGroup>
    </form>
  );
}

type CommissionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the keyboard goes afterwards, when not back to the button that opened it. */
  finalFocus?: () => void;
};

/** The one commission form, opened from the landing page and from inside the gallery. */
export function CommissionSheet({ open, onOpenChange, finalFocus }: CommissionSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 bg-paper data-[side=right]:w-full data-[side=right]:sm:max-w-lg" finalFocus={finalFocus}>
        <SheetHeader className="px-5 pt-6 pr-14 sm:px-8">
          <SheetTitle className="text-3xl leading-tight font-normal">Commission a piece</SheetTitle>
          <SheetDescription className="text-base">
            Tell us what you have in mind and we’ll help you find the right artist.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-10 sm:px-8">
          <CommissionForm onSent={() => onOpenChange(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function CommissionButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)}>Start a request</Button>
      <CommissionSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
