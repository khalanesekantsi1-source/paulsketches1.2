import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { auth } from "./auth";

/** The person who is signed in. */
export type Viewer = { id: string; email: string; name: string; role: "artist" | "admin"; approved: boolean };

async function find(keepSignedIn: boolean): Promise<Viewer | null> {
  const asked = await headers();
  // Most visitors have no account, and their pages have to work when the account database doesn't.
  if (!getSessionCookie(asked)) return null;
  const session = await auth().api.getSession({ headers: asked, query: keepSignedIn ? undefined : { disableRefresh: true } });
  if (!session) return null;
  const { id, email, name } = session.user;
  const profile = await db().profiles.findUnique({ where: { id }, select: { display_name: true, role: true, approved: true } });
  return {
    id,
    email,
    name: profile?.display_name.trim() || name,
    role: profile?.role === "admin" ? "admin" : "artist",
    approved: profile?.approved ?? false,
  };
}

/** Who is asking, or null when they aren't signed in. Looked up once for each request. */
export const getViewer = cache(() => find(false));

/** The same, and it makes the session last longer. Pages can't do that, because they can't set cookies. */
export const getViewerAndStay = () => find(true);

/** Approved artists and administrators may send in artworks, posts and pictures. */
export const canSubmit = ({ role, approved }: Viewer) => approved || role === "admin";

/** For links only an administrator needs to see. It never stops a page from showing. */
export async function isAdminLooking(): Promise<boolean> {
  try {
    return (await getViewer())?.role === "admin";
  } catch (error) {
    // Next.js says "this page needs a visitor" by throwing.
    unstable_rethrow(error);
    console.error("Couldn’t tell who is looking:", error);
    return false;
  }
}
