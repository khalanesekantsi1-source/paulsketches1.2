"use client";

import Link from "next/link";
import { useState } from "react";
import { MoreHorizontal, UserMinus, UserRound } from "lucide-react";
import { approveArtist, turnDownArtist } from "@/app/actions/admin";
import { ArtistInitials } from "@/components/site/artist-initials";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { longDate } from "@/lib/dates";
import { Empty } from "./admin-page";
import { Confirm } from "./confirm";
import { SectionTabs } from "./section-tabs";
import { EarlierNote, TurnDown } from "./turn-down";
import { useSave } from "./use-save";

type Artist = { id: string; name: string; bio: string | null; district: string | null; makes: string; approved: boolean; turnedDown: boolean; note: string | null; joined: string; pieces: number };

export function ArtistsView({ artists }: { artists: Artist[] }) {
  const { save, isBusy, isSaving } = useSave();
  const [leaving, setLeaving] = useState<Artist | null>(null);
  const [refusing, setRefusing] = useState<Artist | null>(null);
  // Apart from who it is about, so their name stays while the dialog fades out.
  const [isRefusing, setIsRefusing] = useState(false);
  const waiting = artists.filter((artist) => !artist.approved && !artist.turnedDown);
  const turnedDown = artists.filter((artist) => artist.turnedDown);
  const approved = artists.filter((artist) => artist.approved);

  const setApproved = (artist: Artist, value: boolean) =>
    save({
      key: artist.id,
      ask: () => approveArtist(artist.id, value, artist.turnedDown),
      done: value ? `${artist.name} is approved` : `${artist.name} is no longer approved`,
      detail: value ? "They can now send in work." : "Their profile is hidden from the site.",
      failed: value ? "The artist wasn’t approved" : "The approval wasn’t withdrawn",
    });

  async function turnDown(artist: Artist, note: string) {
    const saved = await save({
      key: artist.id,
      ask: () => turnDownArtist(artist.id, note),
      done: `${artist.name} was turned down`,
      detail: "Your note is in their studio, and on its way by email.",
      failed: "The artist wasn’t turned down",
    });
    if (saved) setIsRefusing(false);
  }

  /** People who asked to be an artist, with what an administrator can answer. */
  const requests = (people: Artist[]) => (
    <ul className="space-y-4">
      {people.map((artist) => (
        <li key={artist.id} className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-start sm:p-5">
          <ArtistInitials name={artist.name} className="size-12 text-lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl wrap-anywhere">{artist.name}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[artist.district, artist.makes].filter(Boolean).join(", ") || "No district or art forms given"}. Joined {longDate(artist.joined)}.
            </p>
            <p className="mt-2 max-w-prose text-sm leading-relaxed whitespace-pre-line">{artist.bio ?? "They haven’t written about themselves yet."}</p>
            {artist.note && <EarlierNote label={artist.turnedDown ? undefined : "You turned them down before: "}>{artist.note}</EarlierNote>}
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
            <Button size="lg" disabled={isBusy} onClick={() => setApproved(artist, true)}>
              {isSaving(artist.id) ? "Saving…" : "Approve artist"}
            </Button>
            {!artist.turnedDown && <Button size="lg" variant="outline" disabled={isBusy} onClick={() => { setRefusing(artist); setIsRefusing(true); }}>Turn down</Button>}
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <SectionTabs
        sections={[
          {
            id: "waiting",
            label: "To approve",
            count: waiting.length,
            content: waiting.length ? requests(waiting) : <Empty title="Nobody is waiting">People who sign up as artists appear here.</Empty>,
          },
          {
            id: "approved",
            label: "Approved",
            count: approved.length,
            content: approved.length ? (
              <div className="rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Artist</TableHead>
                      <TableHead className="hidden lg:table-cell">Makes</TableHead>
                      <TableHead className="text-right">On show</TableHead>
                      <TableHead className="hidden pl-6 md:table-cell">Joined</TableHead>
                      <TableHead className="w-14"><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {approved.map((artist) => (
                      <TableRow key={artist.id}>
                        <TableCell className="py-3 pl-4 whitespace-normal">
                          <div className="flex items-center gap-3">
                            <ArtistInitials name={artist.name} className="size-10 text-base" />
                            <div className="min-w-0">
                              <p className="font-medium wrap-anywhere">{artist.name}</p>
                              <p className="text-muted-foreground">{artist.district || "No district given"}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden max-w-xs truncate text-muted-foreground lg:table-cell">{artist.makes || "Not given"}</TableCell>
                        <TableCell className="text-right tabular-nums">{artist.pieces}</TableCell>
                        <TableCell className="hidden pl-6 text-muted-foreground md:table-cell">{longDate(artist.joined)}</TableCell>
                        <TableCell className="pr-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10 md:size-8" aria-label={`Actions for ${artist.name}`} />}>
                              <MoreHorizontal />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52 *:data-[slot=dropdown-menu-item]:min-h-10 md:*:data-[slot=dropdown-menu-item]:min-h-8">
                              <DropdownMenuItem render={<Link href={"/artists/" + artist.id} />}><UserRound />See their profile</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onClick={() => setLeaving(artist)}><UserMinus />Withdraw approval</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <Empty title="No approved artists yet">Artists you approve are listed here.</Empty>
            ),
          },
          {
            id: "turned-down",
            label: "Turned down",
            count: turnedDown.length,
            content: turnedDown.length ? requests(turnedDown) : <Empty title="Nobody turned down">People you turn down are kept here, in case you change your mind.</Empty>,
          },
        ]}
      />
      <Confirm
        open={Boolean(leaving)}
        title={`Withdraw ${leaving?.name}’s approval?`}
        action={isBusy ? "Withdrawing…" : "Withdraw approval"}
        isBusy={isBusy}
        onConfirm={async () => {
          if (leaving) await setApproved(leaving, false);
          setLeaving(null);
        }}
        onClose={() => setLeaving(null)}
      >
        Their profile leaves the site and they can’t send in new work. Pieces already on show stay up until you take them down.
      </Confirm>
      <TurnDown open={isRefusing} title={`Turn ${refusing?.name} down?`} isBusy={isBusy} onConfirm={(note) => refusing && turnDown(refusing, note)} onClose={() => setIsRefusing(false)}>
        They’ll read your note in their studio and by email. They can change their profile and ask again.
      </TurnDown>
    </>
  );
}
