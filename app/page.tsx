import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

type Artwork = {
  id: string; title: string; slug: string; medium: string | null;
  thumb_path: string | null; image_path: string | null;
  price_amount: number | null; currency: string | null;
};

export default async function HomePage() {
  const supabase = await createClient();
  let works: Artwork[] = [];
  if (supabase) {
    const { data } = await supabase.from("artworks")
      .select("id,title,slug,medium,thumb_path,image_path,price_amount,currency")
      .eq("published", true).order("created_at", { ascending: false }).limit(3);
    works = (data || []) as Artwork[];
  }

  return (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow">An independent art space · Lesotho</div>
          <h1>Art that<br />holds a <em>story.</em></h1>
          <p className="hero-copy">A home for original drawings, thoughtful collections and the artists behind them. Discover work made with patience, feeling and a point of view.</p>
          <div className="hero-actions">
            <Link className="button" href="/discover">Explore the collection <span>↗</span></Link>
            <Link className="button secondary" href="/gallery">Enter the 3D gallery</Link>
          </div>
        </div>
        <div className="hero-art" aria-label="Abstract charcoal-inspired artwork">
          <span className="hero-index">01 / ORIGINAL WORKS</span>
          <div className="art-orbit" />
          <div className="art-note"><strong>Made by hand.<br />Kept for a lifetime.</strong><span>Charcoal · Graphite · Mixed media</span></div>
        </div>
      </section>
      <div className="marquee">Original work <span>✳</span> Independent artists <span>✳</span> Stories in every line <span>✳</span> Made in Lesotho</div>
      <section className="section">
        <div className="section-head">
          <div><div className="section-kicker">01 — Selected works</div><h2>Pieces worth<br /><em>spending time with.</em></h2></div>
          <Link className="text-link" href="/discover">View all works ↗</Link>
        </div>
        {works.length ? (
          <div className="art-grid">
            {works.map((work) => {
              const image = work.thumb_path && supabase ? supabase.storage.from("artworks").getPublicUrl(work.thumb_path).data.publicUrl : null;
              return <article className="art-card" key={work.id}>
                <Link className="art-image" href={"/artwork/" + work.slug}>
                  {image ? <img src={image} alt={work.title} /> : <div className="art-placeholder">Original work</div>}
                </Link>
                <div className="art-meta"><div><h3>{work.title}</h3><p>{work.medium || "Original artwork"}</p></div>
                  <span className="art-price">{work.price_amount != null ? (work.currency || "LSL") + " " + work.price_amount : "Enquire"}</span></div>
              </article>;
            })}
          </div>
        ) : <div className="empty-state">The collection is being prepared. New original works will appear here soon.</div>}
      </section>
      <section className="split-band">
        <div><div className="section-kicker" style={{color:"#c7b99f"}}>02 — For artists</div><h2>Your work deserves<br />a place of its own.</h2><p>Create a profile, present your portfolio and connect with people who value original work. Paulssketches is being built as a platform for artists and creative voices.</p><Link className="button" href="/sign-up">Create an artist profile ↗</Link></div>
        <div className="split-visual" aria-hidden="true" />
      </section>
      <section className="section">
        <div className="section-head"><div><div className="section-kicker">03 — Explore</div><h2>More than a<br /><em>wall of pictures.</em></h2></div></div>
        <div className="art-grid">
          <Link className="artist-card" href="/artists"><span className="mono">01 / PEOPLE</span><h3>Meet the artists</h3><p className="prose">Discover the people, ideas and processes behind the work.</p><span className="text-link">Browse artists ↗</span></Link>
          <Link className="artist-card" href="/gallery"><span className="mono">02 / SPACE</span><h3>Walk the gallery</h3><p className="prose">Step inside the original interactive 3D exhibition experience.</p><span className="text-link">Enter gallery ↗</span></Link>
          <Link className="artist-card" href="/sign-in"><span className="mono">03 / STUDIO</span><h3>Build your presence</h3><p className="prose">Manage your artist profile and upload your original work.</p><span className="text-link">Open artist studio ↗</span></Link>
        </div>
      </section>
    </>
  );
}
