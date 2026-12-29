import { redirect } from "next/navigation";
import { privatePage } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import AdminClient from "./admin-client";

export const metadata = privatePage("Admin");

export default async function AdminPage() {
  const db = await createClient();
  if (!db) redirect("/sign-in");

  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/studio");

  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [artistsResult, worksResult, publishedWorksResult, inquiriesResult, searchesResult, viewsResult, creditedArtistsResult, approvedArtistsCount, publishedArtworksCount] = await Promise.all([
    db.from("profiles")
      .select("id,display_name,bio,district,mediums,art_forms,approved,created_at")
      .eq("role", "artist")
      .eq("approved", false)
      .order("created_at", { ascending: false })
      .limit(100),
    db.from("artworks")
      .select("id,title,slug,artist_id,artist_credit,credited_profile_id,room,slot,category,medium,published,status,created_at")
      .eq("published", false)
      .order("created_at", { ascending: false })
      .limit(100),
    db.from("artworks")
      .select("id,title,slug,artist_id,artist_credit,credited_profile_id,room,slot,category,medium,published,status,created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(10),
    db.from("inquiries")
      .select("id,kind,name,email,message,details,state,created_at,artwork_id")
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("art_searches")
      .select("query,created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    db.from("art_views")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since),
    db.from("profiles")
      .select("id,display_name")
      .eq("role", "artist")
      .eq("approved", true)
      .order("display_name"),
    db.from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "artist")
      .eq("approved", true),
    db.from("artworks")
      .select("id", { count: "exact", head: true })
      .eq("published", true),
  ]);

  const queryError = [
    artistsResult.error,
    worksResult.error,
    publishedWorksResult.error,
    inquiriesResult.error,
    searchesResult.error,
    viewsResult.error,
    creditedArtistsResult.error,
    approvedArtistsCount.error,
    publishedArtworksCount.error,
  ].find((error) => error)?.message || null;

  return (
    <AdminClient
      artists={artistsResult.data || []}
      artworks={worksResult.data || []}
      publishedArtworks={publishedWorksResult.data || []}
      stats={{ publishedArtworks: publishedArtworksCount.count || 0, approvedArtists: approvedArtistsCount.count || 0 }}
      inquiries={inquiriesResult.data || []}
      recentSearches={(searchesResult.data || []).map((x) => x.query)}
      recentViews={viewsResult.count || 0}
      loadError={queryError}
      creditedArtists={creditedArtistsResult.data || []}
    />
  );
}
