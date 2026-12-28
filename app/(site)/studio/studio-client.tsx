"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, ImageIcon, LogOut, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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

type Profile = {
  id: string;
  display_name: string | null;
  bio: string | null;
  district: string | null;
  mediums: string[] | null;
  art_forms: string[] | null;
  website: string | null;
  instagram: string | null;
  avatar_path: string | null;
  profile_theme?: string | null;
  role: string;
  approved: boolean;
} | null;
type Artwork = {
  id: string;
  title: string;
  slug: string;
  category: string;
  medium: string | null;
  status: string;
  published: boolean;
  image_path: string | null;
  thumb_path: string | null;
  artist_credit: string | null;
  room: number;
  slot: number | null;
  created_at: string;
};
type Inquiry = {
  id: string;
  kind: string;
  name: string;
  email: string;
  message: string | null;
  details: Record<string, unknown> | null;
  state: string;
  created_at: string;
  artwork_id: string | null;
};
type Props = {
  user: { id: string; email: string; role: string; approved: boolean };
  initialProfile: Profile;
  initialArtworks: Artwork[];
  initialInquiries: Inquiry[];
  viewCounts: Record<string, number>;
  recentSearches: string[];
};

const categories = ["Painting", "Drawing", "Sculpture", "Ceramics & pottery", "Textiles & weaving", "Crafts & applied art", "Photography", "Digital art", "Printmaking", "Mixed media", "Installation", "Other"];
const districts = ["Berea", "Butha-Buthe", "Leribe", "Mafeteng", "Maseru", "Mohale's Hoek", "Mokhotlong", "Qacha's Nek", "Quthing", "Thaba-Tseka"];
const statuses = [
  ["available", "Available"],
  ["reserved", "Reserved"],
  ["sold", "Sold"],
  ["not_for_sale", "Not for sale"],
] as const;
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
    <section className="rounded-xl border bg-card p-5 sm:p-7">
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

export default function StudioClient({ user, initialProfile, initialArtworks, initialInquiries, viewCounts, recentSearches }: Props) {
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [artworks, setArtworks] = useState(initialArtworks);
  const [inquiries] = useState(initialInquiries);
  const [tab, setTab] = useState("works");
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Artwork | null>(null);
  const canUpload = user.role === "admin" || user.approved;
  const isAdmin = user.role === "admin";

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const db = createClient();
    if (!db) return;
    setBusy(true);
    const f = new FormData(event.currentTarget);
    const list = (key: string) => String(f.get(key) || "").split(",").map((x) => x.trim()).filter(Boolean);
    const row = {
      id: user.id,
      display_name: String(f.get("display_name") || ""),
      bio: String(f.get("bio") || ""),
      district: String(f.get("district") || ""),
      mediums: list("mediums"),
      art_forms: list("art_forms"),
      website: String(f.get("website") || ""),
      instagram: String(f.get("instagram") || ""),
    };
    const { error } = await db.from("profiles").upsert(row);
    setBusy(false);
    if (error) {
      toast.error("Profile not saved", { description: error.message });
      return;
    }
    setProfile({ ...profile, ...row, avatar_path: profile?.avatar_path ?? null, role: profile?.role || "artist", approved: profile?.approved || false });
    toast.success("Profile saved");
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpload) {
      toast("Your account is awaiting approval", { description: "Complete your profile; uploads unlock once the gallery approves you." });
      setTab("profile");
      return;
    }
    const form = event.currentTarget;
    const f = new FormData(form);
    const file = f.get("image");
    const db = createClient();
    const fail = (title: string, description?: string) => toast.error(title, description ? { description } : undefined);

    if (!db || !(file instanceof File) || !file.size) return fail("Choose an artwork image first");
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) return fail("Unsupported image type", "Use a JPG, PNG, WebP or AVIF image.");
    if (file.size > 12 * 1024 * 1024) return fail("Image is too large", "Use an image smaller than 12 MB.");

    const title = String(f.get("title") || "").trim();
    const artistCredit = String(f.get("artist_credit") || "").trim();
    const category = String(f.get("category") || "Other");
    const medium = String(f.get("medium") || "").trim();
    if (!title) return fail("Add a title for the artwork");
    if (!artistCredit) return fail("Add the artist or studio name to credit");

    const widthText = String(f.get("width_cm") || ""), heightText = String(f.get("height_cm") || ""), priceText = String(f.get("price_amount") || "");
    const width = widthText ? Number(widthText) : null, height = heightText ? Number(heightText) : null, price = priceText ? Number(priceText) : null;
    if ((widthText && (!Number.isFinite(width) || Number(width) < 1)) || (heightText && (!Number.isFinite(height) || Number(height) < 1)) || (priceText && (!Number.isFinite(price) || Number(price) < 0))) {
      return fail("Check the size and price", "Sizes must be positive and the price zero or more.");
    }

    const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "artwork";
    const slug = base + "-" + Date.now().toString(36);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "") || "artwork-image";
    const path = user.id + "/" + crypto.randomUUID() + "-" + safeName;

    setBusy(true);
    try {
      const up = await db.storage.from("artworks").upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) return fail("Image upload failed", up.error.message);
      const { data: created, error } = await db.from("artworks").insert({
        artist_id: user.id, title, slug, category, medium: medium || category,
        description: String(f.get("description") || "").trim(), artist_credit: artistCredit,
        credited_profile_id: isAdmin ? null : user.id, image_path: path, thumb_path: path,
        width_cm: width, height_cm: height, price_amount: price, currency: "LSL",
        status: "available", published: false, room: 0, slot: null,
      }).select("id,title,slug,category,medium,status,published,image_path,thumb_path,artist_credit,room,slot,created_at").single();
      if (error || !created) {
        await db.storage.from("artworks").remove([path]);
        return fail("Artwork details not saved", error?.message || "Please try again.");
      }
      setArtworks((current) => [created as Artwork, ...current]);
      setTab("works");
      form.reset();
      toast.success("Artwork submitted for review", { description: "It appears in the gallery once an administrator approves and places it." });
    } catch (error) {
      fail("Upload interrupted", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: string, status: string) {
    const db = createClient();
    if (!db) return;
    const { error } = await db.from("artworks").update({ status }).eq("id", id);
    if (error) toast.error("Status not changed", { description: error.message });
    else {
      setArtworks((a) => a.map((x) => (x.id === id ? { ...x, status } : x)));
      toast.success("Status updated");
    }
  }

  async function deleteArtwork(artwork: Artwork) {
    if (busy) return;
    setBusy(true);
    try {
      const db = createClient();
      if (!db) return;
      // Supabase RLS independently restricts this delete to the owner or an admin.
      const { data: deleted, error } = await db.from("artworks").delete().eq("id", artwork.id).select("id").maybeSingle();
      if (error) return void toast.error("Artwork not deleted", { description: error.message });
      if (!deleted) return void toast.error("Artwork not deleted", { description: "It was not found, or you don’t have permission to delete it." });
      setArtworks((current) => current.filter((item) => item.id !== artwork.id));
      const paths = Array.from(new Set([artwork.image_path, artwork.thumb_path].filter((p): p is string => Boolean(p))));
      const storageError = paths.length ? (await db.storage.from("artworks").remove(paths)).error : null;
      if (storageError) toast("Artwork deleted", { description: "Its stored image couldn’t be cleaned up. Please let the site administrator know." });
      else toast.success("Artwork deleted");
    } catch {
      toast.error("Something went wrong while deleting", { description: "Refresh the page and check your collection." });
    } finally {
      setBusy(false);
      setPendingDelete(null);
    }
  }

  async function hideArtwork(id: string) {
    const db = createClient();
    if (!db) return;
    const { error } = await db.from("artworks").update({ published: false }).eq("id", id);
    if (error) toast.error("Artwork not hidden", { description: error.message });
    else {
      setArtworks((a) => a.map((x) => (x.id === id ? { ...x, published: false } : x)));
      toast.success("Artwork hidden from the gallery");
    }
  }

  async function signOut() {
    const db = createClient();
    await db?.auth.signOut();
    window.location.href = "/";
  }

  const monthViews = Object.values(viewCounts).reduce((sum, count) => sum + count, 0);
  const publishedCount = artworks.filter((a) => a.published).length;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 md:py-16">
      <div className="flex flex-col gap-6 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3">
            {canUpload ? <Badge variant="outline">Approved artist</Badge> : <Badge variant="secondary">Awaiting approval</Badge>}
          </div>
          <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            {profile?.display_name || "Your studio"}
          </h1>
          <p className="mt-2 text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/gallery" className={buttonVariants({ variant: "outline" })}>
            <Box data-icon="inline-start" />
            Open the 3D gallery
          </Link>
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

      {!canUpload && (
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
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={thumb} alt="" className="size-full object-cover" />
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
                                <Badge variant="secondary">Awaiting review</Badge>
                              )}
                              <span className="font-mono">{viewCounts[a.id] || 0} views</span>
                              {a.published && (
                                <Link href={"/gallery#piece=" + encodeURIComponent(a.slug)} className="underline underline-offset-4 hover:text-foreground">
                                  Open in 3D
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:shrink-0">
                          <NativeSelect
                            aria-label={"Status for " + a.title}
                            value={a.status}
                            onChange={(e) => changeStatus(a.id, e.target.value)}
                            size="sm"
                          >
                            {statuses.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
                          </NativeSelect>
                          {isAdmin && (a.published ? (
                            <Button variant="ghost" size="sm" onClick={() => hideArtwork(a.id)}>Hide</Button>
                          ) : (
                            <Link href="/admin" className={buttonVariants({ variant: "ghost", size: "sm" })}>Place</Link>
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
                      <NativeSelect id="up-category" name="category" className="h-10 w-full">
                        {categories.map((value) => <NativeSelectOption key={value} value={value}>{value}</NativeSelectOption>)}
                      </NativeSelect>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="up-medium">Material or medium</FieldLabel>
                      <Input id="up-medium" name="medium" placeholder="e.g. wool, clay, oil paint" className="h-10" />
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
                    <Textarea id="up-desc" name="description" rows={4} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="up-image">Artwork image</FieldLabel>
                    <Input id="up-image" name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required className="h-auto py-2" />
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
            action={user.approved && user.role === "artist" ? (
              <Link href={"/artists/" + user.id} className={buttonVariants({ variant: "outline" })}>
                View public profile
                <ArrowUpRight data-icon="inline-end" className="text-ochre" />
              </Link>
            ) : undefined}
          >
            <form onSubmit={saveProfile} className="max-w-2xl">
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
                  <NativeSelect id="pf-district" name="district" defaultValue={profile?.district || "Maseru"} className="h-10 w-full">
                    {districts.map((d) => <NativeSelectOption key={d} value={d}>{d}</NativeSelectOption>)}
                  </NativeSelect>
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
                    <a href={"mailto:" + i.email} className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-ochre-deep hover:underline">
                      <Mail className="size-3.5" aria-hidden="true" />
                      {i.email}
                    </a>
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{i.message || "No message included."}</p>
                    {i.details && Object.keys(i.details).length > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {Object.entries(i.details).map(([key, value]) => (String(value) ? key + ": " + String(value) : "")).filter(Boolean).join(", ")}
                      </p>
                    )}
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
