"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Field, FieldLabel } from "@/components/ui/field";
import { PageIntro } from "@/components/site/page-intro";

type Artist = {
  id: string;
  display_name: string;
  bio: string;
  district: string | null;
  mediums: string[];
  art_forms: string[];
  approved: boolean;
  created_at: string;
};

type Work = {
  id: string;
  title: string;
  slug: string;
  artist_id: string;
  artist_credit: string | null;
  credited_profile_id: string | null;
  room: number;
  slot: number | null;
  category: string;
  medium: string | null;
  published: boolean;
  status: string;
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

export default function AdminClient({
  artists: initialArtists,
  artworks: initialWorks,
  publishedArtworks: initialPublishedWorks,
  stats,
  inquiries,
  recentSearches,
  recentViews,
  loadError,
  creditedArtists,
}: {
  artists: Artist[];
  artworks: Work[];
  publishedArtworks: Work[];
  stats: { publishedArtworks: number; approvedArtists: number };
  creditedArtists: { id: string; display_name: string }[];
  inquiries: Inquiry[];
  recentSearches: string[];
  recentViews: number;
  loadError: string | null;
}) {
  const [artists, setArtists] = useState(initialArtists);
  const [works, setWorks] = useState(initialWorks);
  const [publishedWorks, setPublishedWorks] = useState(initialPublishedWorks);
  const [publishedNotice, setPublishedNotice] = useState<Work | null>(null);
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [credits, setCredits] = useState<Record<string, string>>({});
  const [creditedProfiles, setCreditedProfiles] = useState<Record<string, string>>({});

  async function approve(id: string, value: boolean) {
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artist:" + id);
    setMessage("");
    setPublishedNotice(null);
    const { data, error } = await db.from("profiles")
      .update({ approved: value })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      setMessage("Artist approval could not be saved: " + error.message);
    } else if (!data) {
      setMessage("No artist record was updated. Check that this account has administrator access, then refresh.");
    } else {
      setArtists((current) => current.filter((artist) => artist.id !== id));
      setMessage(value ? "Artist approved and removed from the pending list." : "Artist approval withdrawn.");
    }
    setPendingAction("");
  }

  async function publish(work: Work) {
    const placement = placements[work.id];
    const credit = (credits[work.id] ?? work.artist_credit ?? "").trim();
    if (!placement) {
      setMessage("Choose the corridor or a room for this artwork.");
      return;
    }
    if (!credit) {
      setMessage("Enter the artist or studio name to credit.");
      return;
    }
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artwork:" + work.id);
    setMessage("");
    setPublishedNotice(null);
    const { data, error } = await db.rpc("admin_publish_artwork", {
      p_artwork_id: work.id,
      p_room: Number(placement),
      p_artist_credit: credit,
      p_credited_profile_id: creditedProfiles[work.id] || null,
    });

    if (error) {
      setMessage("Artwork could not be published: " + error.message);
    } else if (!data?.id) {
      setMessage("No artwork was published. Refresh the review page and try again.");
    } else {
      setWorks((current) => current.filter((item) => item.id !== work.id));
      const published = { ...work, published: true, room: Number(data.room ?? placement), slot: Number.isInteger(data.slot) ? data.slot : null, artist_credit: data.artist_credit || credit };
      setPublishedWorks((current) => [published, ...current.filter((item) => item.id !== work.id)].slice(0, 10));
      setPublishedNotice(published);
      const location = Number(published.room) === 0 ? "the corridor" : "Room " + ["", "I", "II", "III"][Number(published.room)];
      setMessage(work.title + " was published in " + location + (published.slot === null ? "." : " at frame " + (published.slot + 1) + "."));
    }
    setPendingAction("");
  }

  async function unpublish(id: string) {
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artwork:" + id);
    setMessage("");
    setPublishedNotice(null);
    const { data, error } = await db.from("artworks")
      .update({ published: false })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      setMessage("Artwork could not be unpublished: " + error.message);
    } else if (!data) {
      setMessage("No artwork record was updated. Check that this account has administrator access, then refresh.");
    } else {
      setPublishedWorks((current) => current.filter((work) => work.id !== id));
      setMessage("Artwork removed from the public gallery.");
    }
    setPendingAction("");
  }

  const busyFor = (key: string) => pendingAction === key;
  const placeName = (room: number) => (Number(room) === 0 ? "Main corridor" : "Room " + ["", "I", "II", "III"][Number(room)]);

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 md:py-16">
      <PageIntro
        title="Admin dashboard"
        description="Review artist applications and artwork submissions, and keep an eye on collection activity."
      />

      {loadError && (
        <p className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm" role="alert">
          Some review information didn’t load: {loadError}
        </p>
      )}
      {message && (
        <p className="mb-6 rounded-xl border bg-card px-5 py-4 text-sm" role="status">
          {message}
          {publishedNotice && (
            <>
              {" "}
              <Link className="underline underline-offset-4" href={"/gallery#piece=" + encodeURIComponent(publishedNotice.slug)}>
                Open it in the 3D gallery
              </Link>
            </>
          )}
        </p>
      )}

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat value={stats.publishedArtworks} label="Published artworks" />
        <Stat value={stats.approvedArtists} label="Approved artists" />
        <Stat value={artists.length} label="Artists to review" highlight={artists.length > 0} />
        <Stat value={works.length} label="Artworks to review" highlight={works.length > 0} />
      </div>

      <div className="flex flex-col gap-6">
        <Panel title="Artist applications" count={artists.length}>
          {artists.length ? (
            <ul className="divide-y">
              {artists.map((artist) => (
                <li key={artist.id} className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <p className="font-heading text-xl">{artist.display_name || "Unnamed artist"}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {[artist.district || "District not set", ...(artist.art_forms || []), ...(artist.mediums || [])].join(", ")}
                    </p>
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{artist.bio || "No biography yet."}</p>
                  </div>
                  <Button disabled={Boolean(pendingAction)} onClick={() => approve(artist.id, true)}>
                    <Check data-icon="inline-start" />
                    {busyFor("artist:" + artist.id) ? "Approving…" : "Approve artist"}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No artist applications are waiting.</Empty>
          )}
        </Panel>

        <Panel title="Artwork submissions" count={works.length}>
          {works.length ? (
            <ul className="divide-y">
              {works.map((work) => {
                const credit = credits[work.id] ?? work.artist_credit ?? "";
                const placement = placements[work.id] ?? "";
                return (
                  <li key={work.id} className="grid gap-5 py-6 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_260px]">
                    <div className="min-w-0">
                      <p className="font-heading text-xl">{work.title}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {[work.artist_credit || "Credit needed", work.category, work.medium].filter(Boolean).join(", ")}
                      </p>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor={"credit-" + work.id}>Artist or studio name</FieldLabel>
                          <Input
                            id={"credit-" + work.id}
                            value={credit}
                            maxLength={120}
                            onChange={(event) => setCredits((current) => ({ ...current, [work.id]: event.target.value }))}
                            placeholder="Name to show in the gallery"
                            className="h-10"
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor={"profile-" + work.id}>Link to an artist profile</FieldLabel>
                          <NativeSelect
                            id={"profile-" + work.id}
                            value={creditedProfiles[work.id] ?? work.credited_profile_id ?? ""}
                            onChange={(event) => setCreditedProfiles((current) => ({ ...current, [work.id]: event.target.value }))}
                            className="h-10 w-full"
                          >
                            <NativeSelectOption value="">Credit by name only</NativeSelectOption>
                            {creditedArtists.map((artist) => <NativeSelectOption key={artist.id} value={artist.id}>{artist.display_name}</NativeSelectOption>)}
                          </NativeSelect>
                        </Field>
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 rounded-lg bg-paper p-4">
                      <Field>
                        <FieldLabel htmlFor={"place-" + work.id}>Hang it in</FieldLabel>
                        <NativeSelect
                          id={"place-" + work.id}
                          value={placement}
                          onChange={(event) => setPlacements((current) => ({ ...current, [work.id]: event.target.value }))}
                          className="h-10 w-full bg-card"
                        >
                          <NativeSelectOption value="">Choose a location</NativeSelectOption>
                          <NativeSelectOption value="0">Main corridor</NativeSelectOption>
                          <NativeSelectOption value="1">Room I</NativeSelectOption>
                          <NativeSelectOption value="2">Room II</NativeSelectOption>
                          <NativeSelectOption value="3">Room III</NativeSelectOption>
                        </NativeSelect>
                      </Field>
                      <Button
                        disabled={Boolean(pendingAction) || !placement || !credit.trim()}
                        onClick={() => publish(work)}
                      >
                        {busyFor("artwork:" + work.id) ? "Publishing…" : "Approve and publish"}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No artwork is waiting for review.</Empty>
          )}
        </Panel>

        <Panel title="Recently published">
          {publishedWorks.length ? (
            <ul className="divide-y">
              {publishedWorks.map((work) => (
                <li key={work.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{work.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {work.artist_credit || "Artist credit"}, {placeName(work.room)}
                      {work.slot === null ? "" : ", frame " + (work.slot + 1)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={"/gallery#piece=" + encodeURIComponent(work.slug)}>
                      Open in 3D
                      <ArrowUpRight data-icon="inline-end" className="text-ochre" />
                    </Link>
                    <Button variant="ghost" size="sm" disabled={Boolean(pendingAction)} onClick={() => unpublish(work.id)}>
                      Unpublish
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Published artworks will appear here with a link to their place in the gallery.</Empty>
          )}
        </Panel>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Panel title="Enquiries" count={inquiries.length}>
            {inquiries.length ? (
              <ul className="divide-y">
                {inquiries.map((inquiry) => (
                  <li key={inquiry.id} className="py-5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-medium">
                        {inquiry.name} <span className="font-normal text-muted-foreground">about {inquiry.kind}</span>
                      </p>
                      <span className="font-mono text-xs text-muted-foreground">{new Date(inquiry.created_at).toLocaleDateString()}</span>
                    </div>
                    <a href={"mailto:" + inquiry.email} className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-ochre-deep hover:underline">
                      <Mail className="size-3.5" aria-hidden="true" />
                      {inquiry.email}
                    </a>
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{inquiry.message || "No message included."}</p>
                    {inquiry.details && Object.keys(inquiry.details).length > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {Object.entries(inquiry.details).map(([key, value]) => (String(value) ? key + ": " + String(value) : "")).filter(Boolean).join(", ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No enquiries yet.</Empty>
            )}
          </Panel>
          <Panel title="Recent searches">
            {recentSearches.length ? (
              <ul className="divide-y text-sm">
                {recentSearches.map((query, i) => <li key={query + "-" + i} className="py-2.5">{query}</li>)}
              </ul>
            ) : (
              <Empty>Searches will appear here as visitors browse.</Empty>
            )}
            <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
              <span className="font-mono text-foreground">{recentViews}</span> artwork views in the last 30 days
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label, highlight = false }: { value: number; label: string; highlight?: boolean }) {
  return (
    <div className={"rounded-xl border px-5 py-4 " + (highlight ? "border-ochre/50 bg-ochre/10" : "bg-card")}>
      <div className="font-mono text-2xl">{value}</div>
      <div className="mt-1 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function Panel({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-7">
      <h2 className="mb-5 text-2xl">
        {title}
        {count !== undefined && <span className="ml-2 font-mono text-base text-muted-foreground">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
