"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Box, EyeOff, FileText, ImageIcon, MoreHorizontal, Pencil } from "lucide-react";
import { publishArtwork, takeDownArtwork, turnDownArtwork } from "@/app/actions/admin";
import { Choice } from "@/components/site/choice";
import { Photo } from "@/components/site/photo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { longDate } from "@/lib/dates";
import { statusLabel } from "@/lib/artwork";
import { cn } from "@/lib/utils";
import { Empty } from "./admin-page";
import { Confirm } from "./confirm";
import { EditArtwork, type EditableWork } from "./edit-artwork";
import { SectionTabs } from "./section-tabs";
import { EarlierNote, TurnDown } from "./turn-down";
import { useSave } from "./use-save";

type Work = EditableWork & {
  slug: string;
  /** The linked artist, who may have lost their approval since. */
  profileName: string | null;
  room: number;
  slot: number | null;
  /** Why it was turned down. */
  note: string | null;
  created_at: string;
  picture: string | null;
  views: number;
};
type Artist = { id: string; name: string };

const PLACES = [
  { value: "0", label: "Main corridor" },
  { value: "1", label: "Room I" },
  { value: "2", label: "Room II" },
  { value: "3", label: "Room III" },
];
const NAME_ONLY = { value: "", label: "Credit by name only" };
const profileChoices = (artists: Artist[]) => [NAME_ONLY, ...artists.map((artist) => ({ value: artist.id, label: artist.name }))];
const placeOf = (work: Work) => (PLACES[work.room]?.label ?? "Not placed") + (work.slot === null ? "" : `, frame ${work.slot + 1}`);
const kindOf = (work: Work) => [...new Set([work.category, work.medium].filter(Boolean))].join(", ");

function Picture({ src, className }: { src: string | null; className: string }) {
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-paper-deep", className)}>
      {src ? <Photo src={src} alt="" fill sizes="10rem" className="object-cover" /> : <ImageIcon aria-hidden="true" className="size-5 text-muted-foreground" />}
    </span>
  );
}

/** A piece someone sent in. One that was turned down can still be published. */
function Submission({ work, artists, isTurnedDown }: { work: Work; artists: Artist[]; isTurnedDown?: boolean }) {
  const { save, isBusy, isSaving } = useSave();
  const [place, setPlace] = useState<string | null>(null);
  const [profile, setProfile] = useState(work.credited_profile_id ?? "");
  const [credit, setCredit] = useState(work.artist_credit ?? "");
  const [isRefusing, setIsRefusing] = useState(false);

  function publish(event: FormEvent) {
    event.preventDefault();
    save({
      key: work.id,
      ask: () => publishArtwork({ id: work.id, room: Number(place), credit, profileId: profile || null, wasTurnedDown: isTurnedDown }),
      done: `“${work.title}” is on show`,
      detail: `Hanging in: ${PLACES[Number(place)].label}.`,
      failed: "The piece wasn’t published",
    });
  }

  async function turnDown(note: string) {
    const saved = await save({
      key: work.id,
      ask: () => turnDownArtwork(work.id, note),
      done: `“${work.title}” was turned down`,
      detail: "Your note is in the artist’s studio, and on its way by email.",
      failed: "The piece wasn’t turned down",
    });
    if (saved) setIsRefusing(false);
  }

  return (
    <li className="flex flex-col gap-5 rounded-xl border bg-card p-4 sm:flex-row sm:p-5">
      <Picture src={work.picture} className="aspect-4/3 w-full sm:aspect-square sm:size-40" />
      <form onSubmit={publish} className="min-w-0 flex-1">
        <h2 className="text-xl wrap-anywhere">{work.title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{kindOf(work)}. Sent in on {longDate(work.created_at)}.</p>
        {isTurnedDown && work.note && <EarlierNote>{work.note}</EarlierNote>}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Field>
            <FieldLabel htmlFor={"credit-" + work.id}>Artist or studio name</FieldLabel>
            <Input id={"credit-" + work.id} value={credit} required maxLength={120} onChange={(event) => setCredit(event.target.value)} className="h-10 bg-background" />
          </Field>
          <Field>
            <FieldLabel htmlFor={"profile-" + work.id}>Artist profile</FieldLabel>
            <Choice
              id={"profile-" + work.id}
              value={profile}
              onChange={setProfile}
              options={profileChoices(artists)}
              className="w-full bg-background data-[size=default]:h-10"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={"place-" + work.id}>Hang it in</FieldLabel>
            <Choice
              id={"place-" + work.id}
              value={place}
              onChange={setPlace}
              options={PLACES}
              placeholder="Choose a place"
              className="w-full bg-background data-[size=default]:h-10"
            />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={isBusy || !place || !credit.trim()}>
            {isSaving(work.id) ? "Saving…" : "Approve and publish"}
          </Button>
          {!isTurnedDown && <Button type="button" size="lg" variant="outline" disabled={isBusy} onClick={() => setIsRefusing(true)}>Turn down</Button>}
        </div>
      </form>
      <TurnDown open={isRefusing} title={`Turn down “${work.title}”?`} isBusy={isBusy} onConfirm={turnDown} onClose={() => setIsRefusing(false)}>
        The artist will read your note in their studio and by email.
      </TurnDown>
    </li>
  );
}

function Published({ works, artists }: { works: Work[]; artists: Artist[] }) {
  const { save, isBusy } = useSave();
  const [leaving, setLeaving] = useState<Work | null>(null);
  const [editing, setEditing] = useState<Work | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  /** Its own artist stays in the list, or saving would drop the link. */
  const profilesFor = (work: Work | null) => {
    const profiles = profileChoices(artists);
    const linked = work?.credited_profile_id;
    return !linked || profiles.some(({ value }) => value === linked) ? profiles : [...profiles, { value: linked, label: `${work.profileName || "Unnamed artist"} (not approved)` }];
  };

  async function takeDown(work: Work) {
    await save({
      key: work.id,
      ask: () => takeDownArtwork(work.id),
      done: `“${work.title}” was taken down`,
      detail: "It’s back in the list of pieces to place.",
      failed: "The piece wasn’t taken down",
    });
    setLeaving(null);
  }

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Piece</TableHead>
            <TableHead className="hidden md:table-cell">Place</TableHead>
            <TableHead className="hidden lg:table-cell">Status</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Views, 30 days</TableHead>
            <TableHead className="hidden pl-6 xl:table-cell">Added</TableHead>
            <TableHead className="w-14"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {works.map((work) => (
            <TableRow key={work.id}>
              <TableCell className="py-3 pl-4 whitespace-normal">
                <div className="flex items-center gap-3">
                  <Picture src={work.picture} className="size-12" />
                  <div className="min-w-0">
                    <p className="font-medium wrap-anywhere">{work.title}</p>
                    <p className="text-muted-foreground">{work.artist_credit || "No credit"}<span className="md:hidden">, {placeOf(work)}</span></p>
                  </div>
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">{placeOf(work)}</TableCell>
              <TableCell className="hidden lg:table-cell"><Badge variant="outline">{statusLabel(work.status)}</Badge></TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">{work.views.toLocaleString("en")}</TableCell>
              <TableCell className="hidden pl-6 text-muted-foreground xl:table-cell">{longDate(work.created_at)}</TableCell>
              <TableCell className="pr-3 text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10 md:size-8" aria-label={`Actions for ${work.title}`} />}>
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 *:data-[slot=dropdown-menu-item]:min-h-10 md:*:data-[slot=dropdown-menu-item]:min-h-8">
                    <DropdownMenuItem render={<Link href={"/gallery#piece=" + encodeURIComponent(work.slug)} />}><Box />Open in 3D</DropdownMenuItem>
                    <DropdownMenuItem render={<Link href={"/artwork/" + work.slug} />}><FileText />Open its page</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => { setEditing(work); setIsEditing(true); }}><Pencil />Edit details</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => setLeaving(work)}><EyeOff />Take down</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Confirm
        open={Boolean(leaving)}
        title={`Take down “${leaving?.title}”?`}
        action={isBusy ? "Taking down…" : "Take down"}
        keep="Keep it on show"
        isBusy={isBusy}
        onConfirm={() => leaving && takeDown(leaving)}
        onClose={() => setLeaving(null)}
      >
        Visitors won’t see it in the gallery or on the site. Nothing is deleted, and you can publish it again.
      </Confirm>
      <EditArtwork work={editing} open={isEditing} profiles={profilesFor(editing)} onClose={() => setIsEditing(false)} />
    </div>
  );
}

type ArtworksViewProps = { waiting: Work[]; published: Work[]; turnedDown: Work[]; artists: Artist[] };

export function ArtworksView({ waiting, published, turnedDown, artists }: ArtworksViewProps) {
  return (
    <SectionTabs
      sections={[
        {
          id: "waiting",
          label: "To place",
          count: waiting.length,
          content: waiting.length ? (
            <ul className="space-y-4">{waiting.map((work) => <Submission key={work.id} work={work} artists={artists} />)}</ul>
          ) : (
            <Empty title="Nothing to place">New pieces appear here when artists send them in.</Empty>
          ),
        },
        {
          id: "published",
          label: "On show",
          count: published.length,
          content: published.length ? <Published works={published} artists={artists} /> : <Empty title="Nothing is on show yet">Pieces you publish are listed here.</Empty>,
        },
        {
          id: "turned-down",
          label: "Turned down",
          count: turnedDown.length,
          content: turnedDown.length ? (
            <ul className="space-y-4">{turnedDown.map((work) => <Submission key={work.id} work={work} artists={artists} isTurnedDown />)}</ul>
          ) : (
            <Empty title="Nothing turned down">Pieces you turn down are kept here, in case you change your mind.</Empty>
          ),
        },
      ]}
    />
  );
}
