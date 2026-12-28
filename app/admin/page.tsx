import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminClient from "./admin-client";

export default async function AdminPage() {
  const db = await createClient();
  if (!db) redirect("/sign-in");

  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/studio");

  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [artistsResult, worksResult, publishedWorksResult, inquiriesResult, searchesResult, viewsResult, creditedArtistsResult, approvedArtistsCount, publishedArtworksCount, communityPostsResult] = await Promise.all([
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
    db.from("community_posts")
      .select("id,author_id,body,image_path,status,review_note,created_at,profiles!community_posts_author_id_fkey(display_name,district)")
      .eq("status", "pending").order("created_at", { ascending: true }).limit(100),
  ]);

  const siteVisitStatsResult = await db.rpc("get_site_visit_stats");
  const siteVisitStatsRow = Array.isArray(siteVisitStatsResult.data) ? siteVisitStatsResult.data[0] : null;

  const viewBreakdownResult = await db.from("art_views")
    .select("artwork_id,artworks(title)")
    .order("created_at", { ascending: false })
    .limit(5000);
  const viewCountsMap = new Map<string, { artwork_id: string; title: string; count: number }>();
  for (const view of viewBreakdownResult.data || []) {
    const artwork = Array.isArray(view.artworks) ? view.artworks[0] : view.artworks;
    const current = viewCountsMap.get(view.artwork_id) || { artwork_id: view.artwork_id, title: artwork?.title || "Untitled artwork", count: 0 };
    current.count += 1;
    viewCountsMap.set(view.artwork_id, current);
  }
  const recordedViews = [...viewCountsMap.values()].sort((a,b) => b.count-a.count).slice(0,12);

  const engagementResult = await db.from("artwork_engagement_events")
    .select("artwork_id,duration_ms,artworks(title)")
    .order("created_at", { ascending: false })
    .limit(5000);
  const engagementReady = !engagementResult.error;
  const engagementMap = new Map<string, { artwork_id: string; title: string; opens: number; totalMs: number }>();
  for (const event of engagementResult.data || []) {
    const artwork = Array.isArray(event.artworks) ? event.artworks[0] : event.artworks;
    const current = engagementMap.get(event.artwork_id) || { artwork_id: event.artwork_id, title: artwork?.title || "Untitled artwork", opens: 0, totalMs: 0 };
    current.opens += 1;
    current.totalMs += Number(event.duration_ms || 0);
    engagementMap.set(event.artwork_id, current);
  }
  const engagement = [...engagementMap.values()]
    .map((item) => ({ artwork_id: item.artwork_id, title: item.title, opens: item.opens, averageSeconds: Math.round(item.totalMs / Math.max(1, item.opens) / 1000), totalSeconds: Math.round(item.totalMs / 1000) }))
    .sort((a, b) => b.opens - a.opens || b.totalSeconds - a.totalSeconds)
    .slice(0, 12);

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
    communityPostsResult.error,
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
      communityPosts={communityPostsResult.data || []}
      engagement={engagement}
      engagementReady={engagementReady}
      recordedViews={recordedViews}
      siteVisitStats={{ visits: Number(siteVisitStatsRow?.visits ?? 0), uniqueVisitors: Number(siteVisitStatsRow?.unique_visitors ?? 0), ready: !siteVisitStatsResult.error }}
    />
  );
}
