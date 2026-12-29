import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Sends anyone but an administrator away. Every admin page calls it itself, because a layout isn't run again on each visit. */
export const requireAdmin = cache(async () => {
  const db = await createClient();
  if (!db) redirect("/sign-in");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  const { data: profile } = await db.from("profiles").select("role,display_name").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/studio");
  return { db, user: { id: user.id, email: user.email ?? "", name: profile.display_name?.trim() || "Administrator" } };
});

export type Queue = { artworks: number; artists: number; posts: number; enquiries: number };

/** How much is waiting for an administrator. */
export const loadQueue = cache(async (): Promise<Queue> => {
  const { db } = await requireAdmin();
  const some = { count: "exact" as const, head: true };
  const [artworks, artists, posts, enquiries] = await Promise.all([
    db.from("artworks").select("id", some).eq("published", false),
    db.from("profiles").select("id", some).eq("role", "artist").eq("approved", false),
    db.from("community_posts").select("id", some).eq("status", "pending"),
    db.from("inquiries").select("id", some).eq("state", "new"),
  ]);
  return { artworks: artworks.count ?? 0, artists: artists.count ?? 0, posts: posts.count ?? 0, enquiries: enquiries.count ?? 0 };
});
