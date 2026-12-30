"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, MoreHorizontal, UserMinus, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { ArtistInitials } from "@/components/site/artist-initials";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { longDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { Empty } from "./admin-page";
import { Confirm } from "./confirm";
import { SectionTabs } from "./section-tabs";
import { useSave } from "./use-save";

type Artist = { id: string; name: string; bio: string | null; district: string | null; makes: string; approved: boolean; joined: string; pieces: number; rejectedAt?: string | null; rejectionReason?: string | null };

export function ArtistsView({ artists }: { artists: Artist[] }) {
  const { save, isBusy, isSaving } = useSave();
  const router = useRouter();
  const [leaving, setLeaving] = useState<Artist | null>(null);
  const [rejecting, setRejecting] = useState<Artist | null>(null);
  const [reason, setReason] = useState("");
  const [email, setEmail] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [rejectingNow, setRejectingNow] = useState(false);
  const waiting = artists.filter((artist) => !artist.approved && !artist.rejectedAt);
  const approved = artists.filter((artist) => artist.approved);
  const rejected = artists.filter((artist) => Boolean(artist.rejectedAt));

  const setApproved = (artist: Artist, value: boolean) =>
    save({
      key: artist.id,
      ask: (db) => db.from("profiles").update({ approved: value, rejected_at: null, rejection_reason: null }).eq("id", artist.id).select("id").maybeSingle(),
      done: value ? `${artist.name} is approved` : `${artist.name} is no longer approved`,
      detail: value ? "They can now send in work." : "Their profile is hidden from the site.",
      failed: value ? "The artist wasn’t approved" : "The approval wasn’t withdrawn",
    });

  async function openRejection(artist: Artist) {
    setRejecting(artist);
    setReason("");
    setEmail("");
    setEmailLoading(true);
    const db = createClient();
    if (!db) {
      toast.error("Could not connect to the admin service.");
      setEmailLoading(false);
      return;
    }
    const { data, error } = await db.rpc("admin_get_artist_email", { p_artist_id: artist.id });
    if (error || typeof data !== "string" || !data.trim()) {
      toast.error("Applicant email could not be loaded", { description: error?.message ?? "No email address is available for this account." });
    } else {
      setEmail(data.trim());
    }
    setEmailLoading(false);
  }

  async function rejectAndPrepareEmail() {
    if (!rejecting || !email || !reason.trim() || rejectingNow) return;
    const db = createClient();
    if (!db) return;
    setRejectingNow(true);
    const { data, error } = await db.from("profiles")
      .update({ approved: false, rejected_at: new Date().toISOString(), rejection_reason: reason.trim() })
      .eq("id", rejecting.id)
      .eq("approved", false)
      .is("rejected_at", null)
      .select("id")
      .maybeSingle();
    setRejectingNow(false);
    if (error || !data) {
      toast.error("The application wasn’t rejected", { description: error?.message ?? "It may already have been reviewed. Refresh and try again." });
      return;
    }
    const subject = "Update on your Pauls Sketches artist application";
    const body = `Hello ${rejecting.name},\n\nThank you for applying to become an artist on Pauls Sketches. After reviewing your application, we are unable to approve it at this time.\n\nReason: ${reason.trim()}\n\nThank you for your interest in being part of the Pauls Sketches creative community.\n\nRegards,\nPauls Sketches Administration`;
    const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setRejecting(null);
    toast.success("Application marked as rejected", { description: "Your email app will open with the message ready for you to review and send." });
    router.refresh();
    window.location.href = mailto;
  }

  return (
    <>
      <SectionTabs
        sections={[
          {
            id: "waiting",
            label: "To approve",
            count: waiting.length,
            content: waiting.length ? (
              <ul className="space-y-4">
                {waiting.map((artist) => (
                  <li key={artist.id} className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-start sm:p-5">
                    <ArtistInitials name={artist.name} className="size-12 text-lg" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-xl wrap-anywhere">{artist.name}</h2>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {[artist.district, artist.makes].filter(Boolean).join(", ") || "No district or art forms given"}. Joined {longDate(artist.joined)}.
                      </p>
                      <p className="mt-2 max-w-prose text-sm leading-relaxed whitespace-pre-line">{artist.bio ?? "They haven’t written about themselves yet."}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      <Button size="lg" variant="outline" disabled={isBusy || emailLoading} onClick={() => void openRejection(artist)}>
                        <Mail /> Reject application
                      </Button>
                      <Button size="lg" disabled={isBusy} onClick={() => setApproved(artist, true)}>
                        {isSaving(artist.id) ? "Approving…" : "Approve artist"}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nobody is waiting">People who sign up as artists appear here.</Empty>
            ),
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
            id: "rejected",
            label: "Rejected",
            count: rejected.length,
            content: rejected.length ? (
              <div className="space-y-3">
                {rejected.map((artist) => (
                  <div key={artist.id} className="rounded-xl border bg-card p-4">
                    <p className="font-medium">{artist.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">Rejected {artist.rejectedAt ? longDate(artist.rejectedAt) : "—"}</p>
                    {artist.rejectionReason && <p className="mt-2 text-sm">{artist.rejectionReason}</p>}
                    <Button className="mt-3" size="sm" variant="outline" onClick={() => void openRejection(artist)}><Mail /> Prepare email</Button>
                  </div>
                ))}
              </div>
            ) : <Empty title="No rejected applications">Applications you reject will be listed here.</Empty>,
          },
        ]}
      />
      <AlertDialog open={Boolean(rejecting)} onOpenChange={(open) => !open && !rejectingNow && setRejecting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject {rejecting?.name ?? "this application"}?</AlertDialogTitle>
            <AlertDialogDescription>Enter a clear reason. The application will be marked as rejected, then your default email app will open with a draft addressed to the applicant. You will still need to send it yourself.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <label htmlFor="artist-rejection-reason" className="text-sm font-medium">Reason for rejection</label>
            <Textarea id="artist-rejection-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain why the application could not be approved…" rows={4} />
            <p className="text-xs text-muted-foreground">{emailLoading ? "Looking up the applicant’s email securely…" : email ? `Email: ${email}` : "Applicant email is not available."}</p>
          </div>
          <AlertDialogFooter>
            <Button type="button" variant="outline" disabled={rejectingNow} onClick={() => setRejecting(null)}>Cancel</Button>
            <Button type="button" variant="destructive" disabled={rejectingNow || emailLoading || !email || !reason.trim()} onClick={() => void rejectAndPrepareEmail()}>
              {rejectingNow ? "Rejecting…" : "Reject and prepare email"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
    </>
  );
}
