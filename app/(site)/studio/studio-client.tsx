"use client";

import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, ImageIcon, LogOut, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { takeDownArtwork } from "@/app/actions/admin";
import { approveUpload, askAgain as askOnServer, deleteArtwork as deleteOnServer, saveProfile as saveOnServer, setArtworkStatus, submitArtwork } from "@/app/actions/studio";
import { districts } from "@/lib/artists";
import { artForms, statuses } from "@/lib/artwork";
import { ask } from "@/lib/ask";
import { authClient } from "@/lib/auth/client";
import type { Viewer } from "@/lib/auth/viewer";
import { PICTURE_TYPES, pictureProblem } from "@/lib/pictures";
import type { Studio, StudioArtwork, StudioProfile } from "@/lib/studio";
import { sendFile } from "@/lib/upload";
import { Choice } from "@/components/site/choice";
import { InquiryDetails } from "@/components/site/inquiry-details";
import { Photo } from "@/components/site/photo";
import { createClient } from "@/lib/supabase/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const roomName = (room: number) => (room === 0 ? "Corridor" : "Room " + ["", "I", "II", "III"][room]);

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border bg-card px-5 py-4">
      <div className="font-mono text-2xl">{value}</div>
      <div className="mt-1 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function Panel({ title, description, children, action }: { title: string; description?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border bg-card p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl">{title}</h2>
          {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function thumbUrl(path: string | null) {
  if (!path) return null;
  const db = createClient();
  return db ? db.storage.from("artworks").getPublicUrl(path).data.publicUrl : null;
}

const numberIn = (value: FormDataEntryValue | null) => (value ? Number(value) : null);

export default function StudioClient({ viewer, initial }: { viewer: Viewer; initial: Studio }) {
  const { inquiries, viewCounts, recentSearches } = initial;
  const [profile, setProfile] = useState<StudioProfile | null>(initial.profile);
  const [artworks, setArtworks] = useState(initial.artworks);
  const [turnedDown, setTurnedDown] = useState(initial.turnedDown);
  const [tab, setTab] = useState("works");
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<StudioArtwork | null>(null);
  const isAdmin = viewer.role === "admin";
  const canUpload = isAdmin || viewer.approved;

  /** There only while the Profile tab is open. */
  const profileForm = useRef<HTMLFormElement>(null);

  async function storeProfile(form: HTMLFormElement): Promise<boolean> {
    const f = new FormData(form);
    const get = (key: string) => String(f.get(key) || "").trim();
    const list = (key: string) => get(key).split(",").map((x) => x.trim()).filter(Boolean);
    const input = {
      display_name: get("display_name"),
      bio: get("bio"),
      district: get("district"),
      mediums: list("mediums"),
      art_forms: list("art_forms"),
      website: get("website"),
      instagram: get("instagram"),
    };
    setBusy(true);
    const answer = await ask(saveOnServer(input));
    setBusy(false);
    if (!answer.ok) {
      toast.error("Profile not saved", { description: answer.error });
      return false;
    }
    setProfile({ id: viewer.id, ...input });
    return true;
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await storeProfile(event.currentTarget)) toast.success("Profile saved");
  }

  async function askAgain() {
    // What they just typed is what they want the gallery to read.
    const form = profileForm.current;
    if (form && (!form.reportValidity() || !(await storeProfile(form)))) return;
    setBusy(true);
    const answer = await ask(askOnServer());
    setBusy(false);
    if (!answer.ok) return void toast.error("The gallery wasn’t asked", { description: answer.error });
    setTurnedDown(null);
    toast.success("You’ve asked again", { description: "The gallery will look at your profile." });
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const file = f.get("image");
    const fail = (title: string, description?: string) => void toast.error(title, description ? { description } : undefined);

    if (!(file instanceof File) || !file.size) return fail("Choose an artwork image first");
    const problem = pictureProblem(file);
    if (problem) return fail("That image can’t be used", problem);
    const get = (key: string) => String(f.get(key) || "").trim();
    if (!get("title")) return fail("Add a title for the artwork");
    if (!get("artist_credit")) return fail("Add the artist or studio name to credit");

    setBusy(true);
    try {
      const approved = await ask(approveUpload({ type: file.type, size: file.size }));
      if (!approved.ok) return fail("Image upload failed", approved.error);
      if (!(await sendFile(approved.data, file))) return fail("Image upload failed", "Check your connection and try again.");
      const answer = await ask(
        submitArtwork({
          title: get("title"),
          artist_credit: get("artist_credit"),
          category: get("category"),
          medium: get("medium"),
          description: get("description"),
          width_cm: numberIn(f.get("width_cm")),
          height_cm: numberIn(f.get("height_cm")),
          price_amount: numberIn(f.get("price_amount")),
          path: approved.data.path,
        }),
      );
      if (!answer.ok) return fail("Artwork details not saved", answer.error);
      setArtworks((current) => [answer.data, ...current]);
      setTab("works");
      form.reset();
      toast.success("Artwork submitted for review", { description: "It appears in the gallery once an administrator approves and places it." });
    } catch {
      fail("Upload interrupted", "Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: string, status: string) {
    const answer = await ask(setArtworkStatus(id, status));
    if (!answer.ok) return void toast.error("Status not changed", { description: answer.error });
    setArtworks((a) => a.map((x) => (x.id === id ? { ...x, status } : x)));
    toast.success("Status updated");
  }

  async function deleteArtwork(artwork: StudioArtwork) {
    if (busy) return;
    setBusy(true);
    const answer = await ask(deleteOnServer(artwork.id));
    setBusy(false);
    setPendingDelete(null);
    if (!answer.ok) return void toast.error("Artwork not deleted", { description: answer.error });
    setArtworks((current) => current.filter((item) => item.id !== artwork.id));
    if (answer.data.picturesRemoved) toast.success("Artwork deleted");
    else toast("Artwork deleted", { description: "Its stored image couldn’t be cleaned up. Please let the site administrator know." });
  }

  async function hideArtwork(id: string) {
    const answer = await ask(takeDownArtwork(id));
    if (!answer.ok) return void toast.error("Artwork not hidden", { description: answer.error });
    setArtworks((a) => a.map((x) => (x.id === id ? { ...x, published: false } : x)));
    toast.success("Artwork hidden from the gallery");
  }

  async function signOut() {
    await authClient.signOut();
    window.location.href = "/";
  }

  const monthViews = Object.values(viewCounts).reduce((sum, count) => sum + count, 0);
  const publishedCount = artworks.filter((a) => a.published).length;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 md:py-16">
      <div className="flex flex-col gap-6 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3">
            {canUpload ? <Badge variant="outline">Approved artist</Badge> : <Badge variant="secondary">{turnedDown ? "Not approved" : "Awaiting approval"}</Badge>}
          </div>
          <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            {profile?.display_name || "Your studio"}
          </h1>
          <p className="mt-2 text-muted-foreground">{viewer.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/gallery" className={buttonVariants({ variant: "outline" })}>
            <Box data-icon="inline-start" />
            Open the 3D gallery
          </Link>
          {canUpload && (
            <Link href="/community#updates" className={buttonVariants({ variant: "outline" })}>
              Post an update
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin" className={buttonVariants({ variant: "outline" })}>
              Admin dashboard
              <ArrowUpRight data-icon="inline-end" className="text-ochre" />
            </Link>
          )}
          <Button variant="ghost" onClick={signOut}>
            <LogOut data-icon="inline-start" />
            Sign out
          </Button>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat value={artworks.length} label="Artworks" />
        <Stat value={publishedCount} label="In the gallery" />
        <Stat value={monthViews} label="Views, last 30 days" />
        <Stat value={inquiries.length} label="Enquiries" />
      </div>

      {!canUpload && turnedDown && (
        <div className="mb-8 rounded-xl border border-ochre/40 bg-ochre/10 px-5 py-4 text-sm leading-relaxed">
          <p className="font-medium">The gallery hasn’t approved your profile yet.</p>
          <p className="mt-1 max-w-prose whitespace-pre-line wrap-anywhere"><span className="text-muted-foreground">From the gallery: </span>{turnedDown}</p>
          <p className="mt-1">Change your profile below, then ask again.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="lg" onClick={() => setTab("profile")}>Change your profile</Button>
            <Button size="lg" disabled={busy} onClick={askAgain}>Ask again</Button>
          </div>
        </div>
      )}
      {!canUpload && !turnedDown && (
        <p className="mb-8 rounded-xl border border-ochre/40 bg-ochre/10 px-5 py-4 text-sm leading-relaxed">
          Your artist application is awaiting approval. Complete your profile below; the Add artwork tab unlocks as soon as the gallery approves you.
        </p>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList variant="line" className="mb-6 w-full justify-start gap-4 overflow-x-auto border-b pb-2">
          <TabsTrigger value="works" className="flex-none px-1">My artworks</TabsTrigger>
          {canUpload && <TabsTrigger value="upload" className="flex-none px-1">Add artwork</TabsTrigger>}
          <TabsTrigger value="profile" className="flex-none px-1">Profile</TabsTrigger>
          <TabsTrigger value="inquiries" className="flex-none px-1">
            Enquiries{inquiries.length ? <span className="ml-1 font-mono text-xs text-muted-foreground">{inquiries.length}</span> : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="works">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Panel
              title="Your collection"
              action={canUpload ? <Button onClick={() => setTab("upload")}>Add artwork</Button> : undefined}
            >
              {artworks.length ? (
                <ul className="divide-y">
                  {artworks.map((a) => {
                    const thumb = thumbUrl(a.thumb_path || a.image_path);
                    return (
                      <li key={a.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 flex-1 items-center gap-4">
                          <div className="size-16 shrink-0 overflow-hidden rounded-md bg-paper-deep">
                            {thumb ? (
                              <Photo src={thumb} alt="" width={64} height={64} className="size-full object-cover" />
                            ) : (
                              <ImageIcon className="m-auto mt-5 size-5 text-muted-foreground" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-heading text-lg leading-tight">{a.title}</p>
                            <p className="mt-0.5 truncate text-sm text-muted-foreground">
                              {[a.artist_credit || profile?.display_name, a.category, a.medium].filter(Boolean).join(", ")}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              {a.published ? (
                                <Badge variant="outline">{roomName(a.room)}</Badge>
                              ) : (
                                <Badge variant="secondary">{a.moderation_status === "rejected" ? "Turned down" : "Awaiting review"}</Badge>
                              )}
                              <span className="font-mono">{viewCounts[a.id] || 0} views</span>
                              {a.published && (
                                <Link href={"/gallery#piece=" + encodeURIComponent(a.slug)} className="underline underline-offset-4 hover:text-foreground">
                                  Open in 3D
                                </Link>
                              )}
                            </div>
                            {!a.published && a.moderation_status === "rejected" && a.review_note && (
                              <p className="mt-2 max-w-prose text-sm whitespace-pre-line wrap-anywhere"><span className="text-muted-foreground">From the gallery: </span>{a.review_note}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:shrink-0">
                          <Choice
                            aria-label={"Status for " + a.title}
                            value={a.status}
                            onChange={(status) => changeStatus(a.id, status)}
                            options={statuses}
                            className="w-32"
                          />
                          {isAdmin && (a.published ? (
                            <Button variant="ghost" size="sm" onClick={() => hideArtwork(a.id)}>Hide</Button>
                          ) : (
                            <Link href="/admin/artworks" className={buttonVariants({ variant: "ghost", size: "sm" })}>Place</Link>
                          ))}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={"Delete " + a.title}
                            disabled={busy}
                            onClick={() => setPendingDelete(a)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {canUpload ? "Your first artwork will appear here. Add a piece to start your collection." : "Your upload area opens once your artist account is approved."}
                </p>
              )}
            </Panel>

            <Panel title="What visitors search for" description="Recent searches on the Discover page.">
              {recentSearches.length ? (
                <ul className="divide-y text-sm">
                  {recentSearches.map((q, i) => <li key={q + "-" + i} className="py-2.5">{q}</li>)}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Searches will appear here as visitors explore.</p>
              )}
            </Panel>
          </div>
        </TabsContent>

        {canUpload && (
          <TabsContent value="upload">
            <Panel title="Add an artwork" description="Your submission stays private until an administrator reviews it and chooses where it hangs.">
              <form onSubmit={upload} className="max-w-2xl">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="up-title">Title</FieldLabel>
                    <Input id="up-title" name="title" required maxLength={120} className="h-10" />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="up-credit">Artist or studio name</FieldLabel>
                    <Input id="up-credit" name="artist_credit" required maxLength={120} defaultValue={isAdmin ? "" : profile?.display_name || ""} placeholder="Name shown with the artwork" className="h-10" />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="up-category">Art form</FieldLabel>
                      <Choice id="up-category" name="category" defaultValue={artForms[0]} options={artForms} className="w-full data-[size=default]:h-10" />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="up-medium">Material or medium</FieldLabel>
                      <Input id="up-medium" name="medium" maxLength={200} placeholder="e.g. wool, clay, oil paint" className="h-10" />
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field>
                      <FieldLabel htmlFor="up-w">Width (cm)</FieldLabel>
                      <Input id="up-w" name="width_cm" type="number" min="1" max="1000" step="0.1" className="h-10" />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="up-h">Height (cm)</FieldLabel>
                      <Input id="up-h" name="height_cm" type="number" min="1" max="1000" step="0.1" className="h-10" />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="up-price">Price (LSL)</FieldLabel>
                      <Input id="up-price" name="price_amount" type="number" min="0" step="0.01" className="h-10" />
                    </Field>
                  </div>
                  <Field>
                    <FieldLabel htmlFor="up-desc">About this work</FieldLabel>
                    <Textarea id="up-desc" name="description" rows={4} maxLength={5000} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="up-image">Artwork image</FieldLabel>
                    <Input id="up-image" name="image" type="file" accept={PICTURE_TYPES.join(",")} required className="h-auto py-2" />
                    <FieldDescription>JPG, PNG, WebP or AVIF, up to 12 MB.</FieldDescription>
                  </Field>
                  <Button type="submit" size="lg" disabled={busy} className="self-start">
                    {busy ? "Uploading…" : isAdmin ? "Add to the review queue" : "Submit for review"}
                  </Button>
                </FieldGroup>
              </form>
            </Panel>
          </TabsContent>
        )}

        <TabsContent value="profile">
          <Panel
            title="Your artist profile"
            description="This is what visitors see in the artists directory."
            action={viewer.approved && !isAdmin ? (
              <Link href={"/artists/" + viewer.id} className={buttonVariants({ variant: "outline" })}>
                View public profile
                <ArrowUpRight data-icon="inline-end" className="text-ochre" />
              </Link>
            ) : undefined}
          >
            <form ref={profileForm} onSubmit={saveProfile} className="max-w-2xl">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="pf-name">Artist or studio name</FieldLabel>
                  <Input id="pf-name" name="display_name" defaultValue={profile?.display_name || ""} required maxLength={80} className="h-10" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="pf-bio">Biography</FieldLabel>
                  <Textarea id="pf-bio" name="bio" rows={5} defaultValue={profile?.bio || ""} maxLength={1200} />
                  <FieldDescription>What you make, how you work, and where your practice comes from.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="pf-district">District</FieldLabel>
                  <Choice id="pf-district" name="district" defaultValue={profile?.district || "Maseru"} options={districts} className="w-full data-[size=default]:h-10" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="pf-forms">Art forms and crafts</FieldLabel>
                    <Input id="pf-forms" name="art_forms" defaultValue={(profile?.art_forms || []).join(", ")} className="h-10" />
                    <FieldDescription>Separate with commas.</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="pf-mediums">Materials or mediums</FieldLabel>
                    <Input id="pf-mediums" name="mediums" defaultValue={(profile?.mediums || []).join(", ")} className="h-10" />
                    <FieldDescription>Separate with commas.</FieldDescription>
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="pf-web">Website</FieldLabel>
                    <Input id="pf-web" name="website" type="url" defaultValue={profile?.website || ""} placeholder="https://" className="h-10" />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="pf-ig">Instagram</FieldLabel>
                    <Input id="pf-ig" name="instagram" type="url" defaultValue={profile?.instagram || ""} placeholder="https://instagram.com/…" className="h-10" />
                  </Field>
                </div>
                <Button type="submit" size="lg" disabled={busy} className="self-start">
                  {busy ? "Saving…" : "Save profile"}
                </Button>
              </FieldGroup>
            </form>
          </Panel>
        </TabsContent>

        <TabsContent value="inquiries">
          <Panel title="Enquiries" description="Messages from visitors about your work.">
            {inquiries.length ? (
              <ul className="divide-y">
                {inquiries.map((i) => (
                  <li key={i.id} className="py-5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-medium">{i.name}</p>
                      <span className="font-mono text-xs text-muted-foreground">{new Date(i.created_at).toLocaleDateString()}</span>
                    </div>
                    <a href={"mailto:" + i.email} className="mt-0.5 inline-flex max-w-full items-center gap-1.5 text-sm wrap-anywhere text-ochre-deep hover:underline">
                      <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                      {i.email}
                    </a>
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{i.message || "No message included."}</p>
                    <InquiryDetails details={i.details} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No enquiries yet. They’ll appear here when visitors ask about your work.</p>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      <AlertDialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && !busy && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pendingDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes it from your studio and, if it’s published, from the public gallery. It can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep artwork</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={busy} onClick={() => pendingDelete && deleteArtwork(pendingDelete)}>
              {busy ? "Deleting…" : "Delete artwork"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
