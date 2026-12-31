import { redirect } from "next/navigation";
import { cache } from "react";
import { getViewer, type Viewer } from "@/lib/auth/viewer";
import { db } from "@/lib/db";

/** Sends anyone but an administrator away. Every admin page calls it itself, because a layout isn't run again on each visit. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (viewer.role !== "admin") redirect("/studio");
  return viewer;
}

export type Queue = { artworks: number; artists: number; posts: number; enquiries: number };

/** How much is waiting for an administrator. */
export const loadQueue = cache(async (): Promise<Queue> => {
  await requireAdmin();
  const [artworks, artists, posts, enquiries] = await Promise.all([
    db().artworks.count({ where: { published: false, moderation_status: { not: "rejected" } } }),
    db().profiles.count({ where: { role: "artist", approved: false, turned_down_at: null } }),
    db().community_posts.count({ where: { status: "pending" } }),
    db().inquiries.count({ where: { state: "new" } }),
  ]);
  return { artworks, artists, posts, enquiries };
});
