import type { Viewer } from "./auth/viewer";
import { db } from "./db";
import { Prisma } from "./generated/prisma/client";
import { isId, text } from "./input";
import { done, refused, type Result } from "./result";
import { openReference } from "./storage";

const NOT_ALLOWED = refused("Only a gallery administrator can do this.");
const NOT_CHANGED = refused("Nothing was changed. Refresh the page and try again.");
const LONGEST_NOTE = 500;

const isAdmin = ({ role }: Viewer) => role === "admin";
const answer = (count: number): Result => (count ? done : NOT_CHANGED);

export async function approveArtist(viewer: Viewer, id: string, approved: boolean): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id) || typeof approved !== "boolean") return NOT_CHANGED;
  const { count } = await db().profiles.updateMany({ where: { id, role: "artist" }, data: { approved } });
  return answer(count);
}

/** What the placing function in the database says when it refuses, or null when something else went wrong. */
function refusalOf(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  const { cause } = (error.meta?.driverAdapterError ?? {}) as { cause?: { originalCode?: string; originalMessage?: string } };
  return cause?.originalCode === "P0001" ? (cause.originalMessage ?? null) : null;
}

export type Placing = { id: string; room: number; credit: string; profileId: string | null };

/** Hangs a waiting piece in the first free frame of a room. The database picks the frame, so two people can't pick the same one. */
export async function publishArtwork(viewer: Viewer, { id, room, credit, profileId }: Placing): Promise<Result> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  if (!isId(id) || !Number.isInteger(room) || (profileId !== null && !isId(profileId))) return NOT_CHANGED;
  const name = text(credit);
  if (name.length > 120) return refused("Enter a name of up to 120 characters.");
  try {
    await db().$transaction(async (tx) => {
      // The function asks the database who is calling. This says so, until the transaction ends.
      await tx.$executeRaw`select set_config('request.jwt.claims', ${JSON.stringify({ sub: viewer.id })}, true)`;
      await tx.$executeRaw`select public.admin_publish_artwork(${id}::uuid, ${room}::integer, ${name}, ${profileId}::uuid)`;
    });
    return done;
  } catch (error) {
    const reason = refusalOf(error);
    if (reason) return refused(reason);
    throw error;
  }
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
  const reason = status === "rejected" ? text(note) : null;
  if (reason === "") return refused("Say why, so the artist knows.");
  if (reason && reason.length > LONGEST_NOTE) return refused("Keep your note under 500 characters.");
  const now = new Date();
  // Someone else may have dealt with it in the meantime.
  const { count } = await db().community_posts.updateMany({
    where: { id, status: from },
    data: { status, review_note: reason, reviewed_by: viewer.id, reviewed_at: now, updated_at: now },
  });
  return answer(count);
}

/** An address where a picture sent with a commission request can be seen for a few minutes. */
export async function openPicture(viewer: Viewer, path: string): Promise<Result<string>> {
  if (!isAdmin(viewer)) return NOT_ALLOWED;
  const address = await openReference(path);
  return address ? { ok: true, data: address } : refused("Refresh the page and try again.");
}
