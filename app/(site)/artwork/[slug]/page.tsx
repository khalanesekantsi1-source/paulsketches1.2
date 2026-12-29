import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Box } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageShell } from "@/components/site/page-intro";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InquiryForm } from "@/components/site/inquiry-form";
import { priceLabel, sizeLabel, statusLabel } from "@/lib/artwork";
import photoUrl from "@/lib/photos";
import { artworkData, artworkSummary, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/site/json-ld";
import { Photo } from "@/components/site/photo";
import { WorkImage } from "@/components/site/work-image";
import ShareButton from "@/components/site/share-button";

type PageProps = { params: Promise<{ slug: string }> };

/** Shared by the page and what search engines are told about it, so it is asked for once. */
const loadWork = cache(async (slug: string) => {
  const db = await createClient();
  if (!db) return null;
  const { data: work } = await db
    .from("artworks")
    .select("id,title,slug,category,medium,description,image_path,status,artist_id,artist_credit,credited_profile_id,price_amount,currency,width_cm,height_cm")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (!work) return null;
  const { data: artist } = work.credited_profile_id
    ? await db.from("profiles").select("id,display_name").eq("id", work.credited_profile_id).maybeSingle()
    : { data: null };
  return {
    work,
    artist,
    artistName: (work.artist_credit || artist?.display_name || "Basotho artist") as string,
    image: work.image_path ? db.storage.from("artworks").getPublicUrl(work.image_path).data.publicUrl : null,
  };
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = await loadWork((await params).slug);
  if (!found) return { title: "Artwork not found" };
  const { work, artistName, image } = found;
  const title = `${work.title} by ${artistName}`;
  return pageMetadata({
    title,
    description: artworkSummary(work, artistName),
    path: "/artwork/" + work.slug,
    picture: image ? { url: photoUrl({ src: image, width: 1080 }), alt: title } : undefined,
    type: "article",
  });
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 border-b py-3 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

export default async function ArtworkPage({ params }: PageProps) {
  const { slug } = await params;
  const found = await loadWork(slug);
  if (!found) notFound();
  const { work, artist, artistName, image } = found;
  const size = sizeLabel(work.width_cm, work.height_cm);
  const price = priceLabel(work.price_amount, work.currency);

  return (
    <PageShell>
      <JsonLd data={artworkData(work, { name: artistName, id: artist?.id ?? null }, image && photoUrl({ src: image, width: 1080 }))} />
      <Link href="/discover" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to the collection
      </Link>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
        <figure className="flex min-h-[360px] items-center justify-center rounded-xl bg-paper-deep p-4 sm:p-10">
          {image ? (
            <WorkImage slug={work.slug}>
              <Photo
                src={image}
                alt={work.title}
                width={1080}
                height={1350}
                sizes="(min-width: 64rem) 50vw, 90vw"
                loading="eager"
                className="h-auto max-h-[75vh] w-auto max-w-full object-contain shadow-[0_18px_40px_#29251d33]"
              />
            </WorkImage>
          ) : (
            <span className="font-heading text-xl italic text-muted-foreground">Image coming soon</span>
          )}
        </figure>

        <div className="lg:pt-4">
          <Badge variant="outline" className="mb-4">{statusLabel(work.status)}</Badge>
          <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl">{work.title}</h1>
          <p className="mt-3 text-lg">
            by{" "}
            {artist?.id ? (
              <Link href={"/artists/" + artist.id} className="border-b border-ochre hover:text-ochre-deep">{artistName}</Link>
            ) : (
              artistName
            )}
          </p>

          {work.description && (
            <p className="mt-6 max-w-prose leading-relaxed whitespace-pre-line text-muted-foreground">{work.description}</p>
          )}

          <dl className="mt-8 rounded-xl border bg-card px-5 py-1">
            {work.category && <Detail label="Art form">{work.category}</Detail>}
            {work.medium && <Detail label="Medium">{work.medium}</Detail>}
            {size && <Detail label="Size"><span className="font-mono">{size}</span></Detail>}
            <Detail label="Price"><span className="font-mono">{price}</span></Detail>
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={"/gallery#piece=" + encodeURIComponent(work.slug)} className={buttonVariants({ variant: "outline" })}>
              <Box data-icon="inline-start" />
              View in the 3D gallery
            </Link>
            <ShareButton title={work.title} />
          </div>

          <div className="mt-12 border-t pt-10">
            <InquiryForm artworkId={work.id} artistId={work.artist_id} title={work.title} artistName={artistName} forSale={work.status === "available"} />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
