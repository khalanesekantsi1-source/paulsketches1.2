import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import CommunityModerationClient from "./moderation-client";

export const dynamic = "force-dynamic";

export default async function CommunityModerationPage() {
  const db = await createClient();
  if (!db) redirect("/sign-in");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/studio");
  const { data, error } = await db.from("community_posts")
    .select("id,author_id,body,image_path,status,review_note,created_at,profiles!community_posts_author_id_fkey(display_name,district)")
    .eq("status", "pending").order("created_at", { ascending: true }).limit(100);
  return <section className="page-shell community-admin"><div className="page-intro">
    <div className="section-kicker">Administrator workspace</div><h1 className="page-heading">Community<br /><em>moderation.</em></h1>
    <p>Review artist updates before they become visible in the public feed.</p><Link className="text-link" href="/admin">← Back to admin dashboard</Link>
  </div><CommunityModerationClient posts={data || []} loadError={error?.message || ""} /></section>;
}
