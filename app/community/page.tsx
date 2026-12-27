import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import CommunityClient from "./community-client";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const db = await createClient();
  let userId: string | null = null;
  let role = "visitor";
  let approved = false;
  let displayName = "";
  if (db) {
    const { data: { user } } = await db.auth.getUser();
    if (user) {
      userId = user.id;
      const { data: profile } = await db.from("profiles")
        .select("role,approved,display_name").eq("id", user.id).maybeSingle();
      role = profile?.role || "artist";
      approved = Boolean(profile?.approved);
      displayName = profile?.display_name || "";
    }
  }

  let posts: any[] = [];
  let loadError = "";
  if (db) {
    let query = db.from("community_posts")
      .select("id,author_id,body,image_path,status,review_note,created_at,profiles!community_posts_author_id_fkey(display_name,district)")
      .order("created_at", { ascending: false }).limit(60);
    if (userId) query = query.or(`status.eq.approved,author_id.eq.${userId}`);
    else query = query.eq("status", "approved");
    const result = await query;
    posts = result.data || [];
    loadError = result.error?.message || "";
  }

  return <CommunityClient posts={posts} user={{ id: userId, role, approved, displayName }} loadError={loadError} />;
}
