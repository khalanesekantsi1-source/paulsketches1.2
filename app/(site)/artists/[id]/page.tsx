import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isBy } from "@/lib/artists";
import photoUrl from "@/lib/photos";
import { artistData, artistSummary, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/site/json-ld";
import { PageShell } from "@/components/site/page-intro";
import { ArtistInitials } from "@/components/site/artist-initials";
import { ArtworkCard } from "@/components/site/artwork-card";
import { ArrowLink } from "@/components/site/arrow-link";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

type PageProps = { params: Promise<{ id: string }> };

/** Shared by the page and what search engines are told about it, so it is asked for once. */
const loadArtist = cache(async (id: string) => {
  const db = await createClient();
  if (!db) return null;

  const { data: artist } = await db
    .from("profiles")
    .select("id,display_name,bio,district,mediums,art_forms,website,instagram,avatar_path,role")
    .eq("id", id)
    .in("role", ["artist", "admin"])
    .eq("approved", true)
    .maybeSingle();

  if (!artist) return null;

  const name = (artist.display_name || "").trim() || "Independent artist";
  const published = () => db
    .from("artworks")
    .select("id,title,slug,category,medium,thumb_path,image_path,artist_credit,artist_id,credited_profile_id,status,price_amount,currency,created_at")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(60);
  const [linked, named] = await Promise.all([
    published().or("artist_id.eq." + id + ",credited_profile_id.eq." + id),
    // Work someone else uploaded for them. Signs that would match any text are taken literally.
    published().ilike("artist_credit", name.replace(/[\\%_]/g, "\\$&")),
  ]);
  const found = new Map([...(linked.data || []), ...(named.data || [])].map((work) => [work.id, work]));
  const pieces = [...found.values()]
    .filter((work) => isBy(artist, work))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return {
    artist,
    name,
    forms: [...new Set([...(artist.art_forms || []), ...(artist.mediums || [])])] as string[],
    pieces: pieces.map((work) => {
      const photo = (path: string | null) => (path ? db.storage.from("artworks").getPublicUrl(path).data.publicUrl : null);
      return { ...work, image: photo(work.thumb_path || work.image_path), fullImage: photo(work.image_path) };
    }),
  };
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = await loadArtist((await params).id);
  if (!found) return { title: "Artist not found" };
  const { artist, name, forms, pieces } = found;
  const shown = pieces.find((work) => work.fullImage);
  return pageMetadata({
    title: name + ", Basotho artist",
    description: artistSummary({ name, bio: artist.bio, district: artist.district, forms }, pieces.length),
    path: "/artists/" + artist.id,
    picture: shown?.fullImage ? { url: photoUrl({ src: shown.fullImage, width: 1080 }), alt: `${shown.title}, by ${name}` } : undefined,
    type: "profile",
  });
}

export default async function ArtistPage({ params }: PageProps) {
  const found = await loadArtist((await params).id);
  if (!found) notFound();
  const { artist, name, forms, pieces } = found;
  const place = artist.district ? artist.district + ", Lesotho" : "Lesotho";

  return (
    <PageShell>
      <JsonLd data={artistData({ id: artist.id, name, bio: artist.bio, district: artist.district, links: [artist.website, artist.instagram] })} />
      <Link href="/artists" className="mb-10 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All artists
      </Link>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <ArtistInitials name={name} className="size-24 text-4xl" />
            <div>
              <h1 className="text-5xl leading-none tracking-tight md:text-6xl">{name}</h1>
              <p className="mt-3 flex items-center gap-1.5 text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" />
                {place}
              </p>
            </div>
          </div>

          <Separator className="my-10" />

          <div className="mb-8 flex items-baseline justify-between gap-4">
            <h2 className="text-3xl">Work</h2>
            <span className="font-mono text-sm text-muted-foreground">
              {pieces.length} {pieces.length === 1 ? "piece" : "pieces"}
            </span>
          </div>

          {pieces.length ? (
            <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
              {pieces.map((work) => {
                return (
                  <ArtworkCard
                    key={work.id}
                    work={{
                      id: work.id,
                      slug: work.slug,
                      title: work.title,
                      image: work.image,
                      detail: [work.category, work.medium].filter(Boolean).join(", "),
                      status: work.status,
                      price:
                        work.status === "available" && work.price_amount != null
                          ? (work.currency || "LSL") + " " + Number(work.price_amount).toLocaleString("en")
                          : null,
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-14 text-center">
              <p className="font-heading text-2xl">No published work yet</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                Pieces appear here once the gallery has reviewed and placed them.
              </p>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-xl border bg-card p-6">
            <h2 className="text-2xl">About</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {artist.bio || name + " hasn’t added a biography yet."}
            </p>
            {forms.length > 0 && (
              <>
                <h3 className="mt-6 mb-3 font-sans text-sm font-semibold">Works in</h3>
                <div className="flex flex-wrap gap-1.5">
                  {forms.map((form) => <Badge key={form} variant="outline">{form}</Badge>)}
                </div>
              </>
            )}
            {(artist.website || artist.instagram) && (
              <div className="mt-6 flex flex-col gap-3 border-t pt-5">
                {artist.website && (
                  <ArrowLink href={artist.website} external className="self-start">
                    <Globe className="size-3.5" aria-hidden="true" />
                    Website
                  </ArrowLink>
                )}
                {artist.instagram && (
                  <ArrowLink href={artist.instagram} external className="self-start">Instagram</ArrowLink>
                )}
              </div>
            )}
          </section>
          <section className="rounded-xl bg-highland p-6 text-paper">
            <p className="font-heading text-xl leading-snug">Interested in a piece or a commission?</p>
            <p className="mt-2 text-sm text-paper/75">Open any artwork to send {name} an enquiry.</p>
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
