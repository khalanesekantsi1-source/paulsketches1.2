import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Box } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageShell } from "@/components/site/page-intro";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import InquiryForm from "./inquiry-form";
import ShareButton from "./share-button";

type PageProps = { params: Promise<{ slug: string }> };

const statusLabel: Record<string, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  not_for_sale: "Not for sale",
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const db = await createClient();
  if (!db) return { title: "Artwork | Paulssketches" };

  const { data: work } = await db
    .from("artworks")
    .select("title,description,image_path,artist_credit")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();

  if (!work) return { title: "Artwork not found | Paulssketches" };

  const title = `${work.title} by ${work.artist_credit || "a Basotho artist"} | Paulssketches`;
  const description = (work.description || "Discover original Basotho artwork on Paulssketches.").slice(0, 180);
  const image = work.image_path
    ? db.storage.from("artworks").getPublicUrl(work.image_path).data.publicUrl
    : undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      ...(image ? { images: [{ url: image, alt: work.title }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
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
  const db = await createClient();
  if (!db) notFound();

  const { data: work } = await db
    .from("artworks")
    .select("id,title,slug,category,medium,description,image_path,status,artist_id,artist_credit,credited_profile_id,price_amount,currency,width_cm,height_cm")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (!work) notFound();

  const { data: artist } = work.credited_profile_id
    ? await db.from("profiles").select("id,display_name").eq("id", work.credited_profile_id).maybeSingle()
    : { data: null };
  const image = work.image_path
    ? db.storage.from("artworks").getPublicUrl(work.image_path).data.publicUrl
    : null;
  const artistName = work.artist_credit || artist?.display_name || "Basotho artist";
  const size = Number(work.width_cm) > 0 && Number(work.height_cm) > 0 ? `${work.width_cm} × ${work.height_cm} cm` : null;
  const price =
    work.price_amount != null
      ? (work.currency || "LSL") + " " + Number(work.price_amount).toLocaleString("en")
      : "Price on request";

  return (
    <PageShell>
      <Link href="/discover" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to the collection
      </Link>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
        <figure className="flex min-h-[360px] items-center justify-center rounded-xl bg-paper-deep p-4 sm:p-10">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={work.title}
              className="max-h-[75vh] w-auto max-w-full object-contain shadow-[0_18px_40px_#29251d33]"
            />
          ) : (
            <span className="font-heading text-xl italic text-muted-foreground">Image coming soon</span>
          )}
        </figure>

        <div className="lg:pt-4">
          <Badge variant="outline" className="mb-4">{statusLabel[work.status] || work.status}</Badge>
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
            <InquiryForm artworkId={work.id} artistId={work.artist_id} title={work.title} artistName={artistName} />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
