import { Landing, type LandingArtist } from "@/components/gallery/landing";
import { LandingCurtain } from "@/components/gallery/landing-curtain";
import type { ArtworkCardData } from "@/components/site/artwork-card";
import { JsonLd } from "@/components/site/json-ld";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { galleryData, pageMetadata, SITE_NAME } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

const TITLE = `${SITE_NAME}: Basotho art in a 3D gallery`;
export const metadata = {
  ...pageMetadata({
    title: TITLE,
    description: "Walk through a 3D gallery of original work by Basotho artists from Lesotho. Meet the artists, ask about a piece or commission your own.",
    path: "/",
  }),
  title: { absolute: TITLE },
};

async function loadLanding(): Promise<{ works: ArtworkCardData[]; artists: LandingArtist[] }> {
  const db = await createClient();
  if (!db) return { works: [], artists: [] };
  const [artworks, profiles] = await Promise.all([
    db
      .from("artworks")
      .select("id,slug,title,category,medium,image_path,thumb_path,status,artist_credit")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(4),
    db.from("profiles").select("id,display_name").eq("approved", true).in("role", ["artist", "admin"]).order("display_name"),
  ]);
  return {
    works: (artworks.data ?? []).map((work) => {
      const path = work.thumb_path || work.image_path;
      return {
        id: work.id,
        slug: work.slug,
        title: work.title,
        image: path ? db.storage.from("artworks").getPublicUrl(path).data.publicUrl : null,
        artist: work.artist_credit,
        detail: [work.category, work.medium].filter(Boolean).join(", "),
        status: work.status,
      };
    }),
    artists: (profiles.data ?? []).map((artist) => ({ id: artist.id, name: artist.display_name || "Independent artist" })),
  };
}

export default async function HomePage() {
  const { works, artists } = await loadLanding();
  return (
    <LandingCurtain>
      <JsonLd data={galleryData()} />
      <SiteHeader overEntrance />
      <Landing works={works} artists={artists} />
      {/* Lies over the entrance, and the hand on it, as the rest of the page does. */}
      <div className="relative">
        <SiteFooter />
      </div>
    </LandingCurtain>
  );
}
