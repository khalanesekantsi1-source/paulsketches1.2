import { redirect } from "next/navigation";
import Link from "next/link";
import { privatePage } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import StudioClient from "./studio-client";

export const metadata = privatePage("Artist studio");

export default async function StudioPage() {
  const supabase = await createClient();
  if (!supabase) {
    return (
      <PageShell>
        <PageIntro
          title="Your work, your space"
          description="Artist accounts aren’t available right now. Please try again later."
          actions={<Link className={buttonVariants({ size: "lg" })} href="/sign-in">Go to sign in</Link>}
        />
      </PageShell>
    );
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const [{ data: profile }, { data: artworks }, { data: inquiries }, { data: searches }] = await Promise.all([
    supabase.from("profiles")
      .select("id,display_name,bio,district,mediums,art_forms,website,instagram,avatar_path,profile_theme,role,approved")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("artworks")
      .select("id,title,slug,category,medium,status,published,image_path,thumb_path,artist_credit,room,slot,created_at")
      .eq("artist_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("inquiries")
      .select("id,kind,name,email,message,details,state,created_at,artwork_id")
      .eq("artist_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("art_searches")
      .select("query,created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const { data: views } = artworks?.length
    ? await supabase.rpc("artist_artwork_view_counts", { p_artist_id: user.id })
    : { data: [] as { artwork_id: string; views: number }[] };

  const viewCounts: Record<string, number> = {};
  (views || []).forEach((row: { artwork_id: string; views: number }) => {
    viewCounts[row.artwork_id] = Number(row.views) || 0;
  });

  return (
    <StudioClient
      user={{ id: user.id, email: user.email || "", role: profile?.role || "artist", approved: profile?.approved || false }}
      initialProfile={profile}
      initialArtworks={artworks || []}
      initialInquiries={inquiries || []}
      viewCounts={viewCounts}
      recentSearches={(searches || []).map((search) => search.query)}
    />
  );
}
