import { statuses } from "./artwork";
import { readDetails, type ArtworkDetails } from "./artwork-details";
import type { Viewer } from "./auth/viewer";
import { db } from "./db";
import { turnedDownMessage } from "./email/messages";
import { notify } from "./email/notify";
import { Prisma } from "./generated/prisma/client";
import { isId, text } from "./input";
import { done, refused, type Result } from "./result";
import { openReference } from "./storage";

const NOT_ALLOWED = refused("Only a gallery administrator can do this.");
const NOT_CHANGED = refused("Nothing was changed. Refresh the page and try again.");
const LONGEST_NOTE = 500;

const isAdmin = ({ role }: Viewer) => role === "admin";
const answer = (count: number): Result => (count ? done : NOT_CHANGED);

/** Why something is turned down. The person it's about reads it. */
function readNote(note: unknown): Result<string> {
  const reason = text(note);
  if (!reason) return refused("Say why, so the artist knows.");
  return reason.length > LONGEST_NOTE ? refused("Keep your note under 500 characters.") : { ok: true, data: reason };
}

/** Emails someone the reason. Not awaited: the decision stands, whatever happens to the email. */
const tellWhy = (id: string, title: string | null, note: string) =>
  void notify([id], turnedDownMessage({ title, note, studioUrl: process.env.SITE_URL + "/studio" }));

/** `wasTurnedDown` is what the administrator saw, so that an old list can't overturn someone else's refusal. */
export async function approveArtist(viewer: Viewer, id: string, approved: boolean, wasTurnedDown = false): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id) || typeof approved !== "boolean") return NOT_CHANGED;
  const { count } = await db().profiles.updateMany({ where: { id, role: "artist", turned_down_at: wasTurnedDown ? { not: null } : null }, data: { approved } });
  return answer(count);
}

/** For someone who waits for approval. They can ask again, and an administrator can still approve them. */
export async function turnDownArtist(viewer: Viewer, id: string, note: string): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id)) return NOT_CHANGED;
  const reason = readNote(note);
  if (!reason.ok) return reason;
  // Someone else may have decided in the meantime.
  const { count } = await db().profiles.updateMany({
    where: { id, role: "artist", approved: false, turned_down_at: null },
    data: { turned_down_at: new Date(), review_note: reason.data },
  });
  if (count) tellWhy(id, null, reason.data);
  return answer(count);
}

/** For a piece that waits to be placed. It gives up the frame it may have had. Nothing is deleted, and it can still be published. */
export async function turnDownArtwork(viewer: Viewer, id: string, note: string): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id)) return NOT_CHANGED;
  const reason = readNote(note);
  if (!reason.ok) return reason;
  const [work] = await db().artworks.updateManyAndReturn({
    where: { id, published: false, moderation_status: { not: "rejected" } },
    data: { room: 0, slot: null, moderation_status: "rejected", review_note: reason.data, reviewed_by: viewer.id, reviewed_at: new Date() },
    select: { artist_id: true, title: true },
  });
  if (!work) return NOT_CHANGED;
  tellWhy(work.artist_id, work.title, reason.data);
  return done;
}

/** What the placing function in the database says when it refuses, or null when something else went wrong. */
function refusalOf(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  const { cause } = (error.meta?.driverAdapterError ?? {}) as { cause?: { originalCode?: string; originalMessage?: string } };
  return cause?.originalCode === "P0001" ? (cause.originalMessage ?? null) : null;
}

/** `wasTurnedDown` is what the administrator saw, as in `approveArtist`. */
export type Placing = { id: string; room: number; credit: string; profileId: string | null; wasTurnedDown?: boolean };

/** Hangs a waiting piece in the first free frame of a room. The database picks the frame, so two people can't pick the same one. */
export async function publishArtwork(viewer: Viewer, { id, room, credit, profileId, wasTurnedDown = false }: Placing): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id) || !Number.isInteger(room) || (profileId !== null && !isId(profileId))) return NOT_CHANGED;
  const name = text(credit);
  if (name.length > 120) return refused("Enter a name of up to 120 characters.");
  try {
    return await db().$transaction(async (tx) => {
      // Locked, so that nobody can turn it down between this look and the change.
      const [work] = await tx.$queryRaw<{ moderation_status: string }[]>`select moderation_status from public.artworks where id = ${id}::uuid for update`;
      if (!work || (work.moderation_status === "rejected") !== wasTurnedDown) return NOT_CHANGED;
      // The function asks the database who is calling. This says so, until the transaction ends.
      await tx.$executeRaw`select set_config('request.jwt.claims', ${JSON.stringify({ sub: viewer.id })}, true)`;
      await tx.$executeRaw`select public.admin_publish_artwork(${id}::uuid, ${room}::integer, ${name}, ${profileId}::uuid)`;
      return done;
    });
  } catch (error) {
    const reason = refusalOf(error);
    if (reason) return refused(reason);
    throw error;
  }
}

/** A `status` of null leaves it as it is, so that a correction can't undo an artist marking a piece as sold. */
export type ArtworkEdit = ArtworkDetails & { id: string; profileId: string | null; status: string | null };

/** Corrects a piece that is on show. It keeps its picture, its frame and its address. */
export async function editArtwork(viewer: Viewer, edit: ArtworkEdit): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  const { id, profileId, status } = edit;
  if (!isId(id) || (profileId !== null && !isId(profileId))) return NOT_CHANGED;
  const details = readDetails(edit);
  if (!details.ok) return details;
  if (status !== null && !statuses.some((each) => each.value === status)) return refused("Choose a status from the list.");

  const work = await db().artworks.findFirst({ where: { id, published: true }, select: { credited_profile_id: true } });
  if (!work) return NOT_CHANGED;
  // A link made before an artist's approval was withdrawn may stay, or nothing else about the piece could be corrected.
  if (profileId !== null && profileId !== work.credited_profile_id && !(await db().profiles.count({ where: { id: profileId, role: "artist", approved: true } }))) {
    return refused("Choose an approved artist profile, or credit by name only.");
  }
  const { count } = await db().artworks.updateMany({
    where: { id, published: true },
    data: { ...details.data, credited_profile_id: profileId, ...(status !== null && { status }) },
  });
  return answer(count);
}

/** Nothing is deleted, and the piece can be put up again. */
export async function takeDownArtwork(viewer: Viewer, id: string): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id)) return NOT_CHANGED;
  const { count } = await db().artworks.updateMany({ where: { id }, data: { published: false } });
  return answer(count);
}

export async function moveEnquiry(viewer: Viewer, id: string, state: string): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id) || !["new", "replied", "closed"].includes(state)) return NOT_CHANGED;
  const { count } = await db().inquiries.updateMany({ where: { id }, data: { state } });
  return answer(count);
}

export type Review = { id: string; from: string; status: string; note: string | null };

/** Approves a post, or turns it down with a reason its author can read. */
export async function reviewPost(viewer: Viewer, { id, from, status, note }: Review): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id) || typeof from !== "string" || !["approved", "rejected"].includes(status)) return NOT_CHANGED;
  const reason = status === "rejected" ? readNote(note) : null;
  if (reason && !reason.ok) return reason;
  const now = new Date();
  // Someone else may have dealt with it in the meantime.
  const { count } = await db().community_posts.updateMany({
    where: { id, status: from },
    data: { status, review_note: reason?.data ?? null, reviewed_by: viewer.id, reviewed_at: now, updated_at: now },
  });
  return answer(count);
}

/** An address where a picture sent with a commission request can be seen for a few minutes. */
export async function openPicture(viewer: Viewer, path: string): Promise<Result<string>> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  const address = await openReference(path);
  return address ? { ok: true, data: address } : refused("Refresh the page and try again.");
}
