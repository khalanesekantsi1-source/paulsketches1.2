import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import InquiryForm from "./inquiry-form";
import ShareButton from "./share-button";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const db = await createClient();
  if (!db) return { title: "Artwork | Pauls Sketches" };

  const { data: work } = await db
    .from("artworks")
    .select("title,description,image_path,artist_credit")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();

  if (!work) return { title: "Artwork not found | Pauls Sketches" };

  const title = `${work.title} by ${work.artist_credit || "a Basotho artist"} | Pauls Sketches`;
  const description = (work.description || "Discover original Basotho artwork on Pauls Sketches.").slice(0, 180);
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

export default async function ArtworkPage({ params }: PageProps) {
  const { slug } = await params;
  const db = await createClient();
  if (!db) notFound();

  const { data: work } = await db
    .from("artworks")
    .select("id,title,slug,category,medium,description,image_path,status,artist_id,artist_credit,credited_profile_id")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (!work) notFound();

  const { data: artist } = work.credited_profile_id
    ? await db.from("profiles").select("display_name").eq("id", work.credited_profile_id).maybeSingle()
    : { data: null };
  const image = work.image_path
    ? db.storage.from("artworks").getPublicUrl(work.image_path).data.publicUrl
    : null;

  return (
    <section className="page-shell">
      <div className="page-intro">
        <div className="hero-actions">
          <Link href={"/gallery#piece=" + encodeURIComponent(work.slug)} className="text-link">View in the 3D gallery ↗</Link>
          <ShareButton title={work.title} />
        </div>
        <div className="section-kicker" style={{ marginTop: 22 }}>{work.category || "Basotho visual art"} · {work.status}</div>
        <h1 className="page-heading">{work.title}</h1>
        <p>{work.medium || "Original work"} · by {work.artist_credit || artist?.display_name || "Basotho artist"}</p>
      </div>
      <div className="dashboard-grid">
        <div style={{ background: "var(--paper2)", minHeight: 360, display: "grid", placeItems: "center" }}>
          {image ? <img src={image} alt={work.title} style={{ maxWidth: "100%", maxHeight: "75vh", objectFit: "contain" }} /> : "Artwork image"}
        </div>
        <div className="panel">
          <h2>About this piece</h2>
          <p className="prose">{work.description || "An original work by an independent artist."}</p>
          <p className="mono">STATUS · {work.status.toUpperCase()}</p>
          <InquiryForm artworkId={work.id} artistId={work.artist_id} title={work.title} />
        </div>
      </div>
    </section>
  );
}
