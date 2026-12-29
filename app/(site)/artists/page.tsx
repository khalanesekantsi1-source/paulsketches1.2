import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { bento, byLatestWork } from "@/lib/artists";
import { ArtistTile } from "@/components/site/artist-tile";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import { buttonVariants } from "@/components/ui/button";

export const metadata = pageMetadata({
  title: "Basotho artists",
  description: "Meet the Basotho artists behind the collection: who they are, where in Lesotho they work and what they make.",
  path: "/artists",
});

async function loadArtists() {
  const db = await createClient();
  if (!db) return [];
  const [profiles, artworks] = await Promise.all([
    db
      .from("profiles")
      .select("id,display_name,bio,district,mediums,art_forms")
      .eq("approved", true)
      .in("role", ["artist", "admin"])
      .order("display_name"),
    db
      .from("artworks")
      .select("slug,title,thumb_path,image_path,artist_id,artist_credit,credited_profile_id")
      .eq("published", true)
      .order("created_at", { ascending: false }),
  ]);
  return byLatestWork(profiles.data ?? [], artworks.data ?? []).map(({ artist, works }) => {
    const shown = works.find((work) => work.thumb_path || work.image_path);
    return {
      id: artist.id as string,
      name: (artist.display_name || "").trim() || "Independent artist",
      district: artist.district as string | null,
      bio: artist.bio as string | null,
      forms: [...new Set<string>([...(artist.art_forms ?? []), ...(artist.mediums ?? [])])],
      works: works.length,
      work: shown
        ? {
            slug: shown.slug as string,
            title: shown.title as string,
            image: db.storage.from("artworks").getPublicUrl(shown.thumb_path || shown.image_path).data.publicUrl,
          }
        : null,
    };
  });
}

export default async function ArtistsPage() {
  const artists = await loadArtists();
  const tiles = bento(artists.length);

  return (
    <PageShell>
      <PageIntro
        title="Meet the artists"
        description="The people and practices behind the collection. Every profile here belongs to an artist approved by the gallery."
      />

      {artists.length ? (
        <ul className="grid grid-flow-dense auto-rows-[11.5rem] grid-cols-2 gap-3 sm:auto-rows-[15rem] sm:gap-5 lg:auto-rows-[17rem] lg:grid-cols-4">
          {artists.map((artist, i) => (
            <ArtistTile key={artist.id} artist={artist} tile={tiles[i]} eager={i < 3} />
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-16 text-center">
          <h2 className="text-3xl">Artist profiles are on their way</h2>
          <p className="mx-auto mt-3 max-w-md text-muted-foreground">
            Profiles appear here once the gallery approves them. If you make work in Lesotho, you can apply today.
          </p>
          <Link href="/sign-in" className={buttonVariants({ size: "lg", className: "mt-7" })}>Join as an artist</Link>
        </div>
      )}
    </PageShell>
  );
}
