import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ id: string }> };

function initials(name: string) {
  return name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "A";
}

export default async function ArtistPage({ params }: PageProps) {
  const { id } = await params;
  const db = await createClient();
  if (!db) notFound();

  const { data: artist } = await db
    .from("profiles")
    .select("id,display_name,bio,district,mediums,art_forms,website,instagram,avatar_path,profile_theme,role")
    .eq("id", id)
    .in("role", ["artist", "admin"])
    .eq("approved", true)
    .maybeSingle();

  if (!artist) notFound();

  const { data: works } = await db
    .from("artworks")
    .select("id,title,slug,category,medium,description,thumb_path,image_path,artist_credit,artist_id,credited_profile_id,status,price_amount,currency,width_cm,height_cm,year_created,materials,technique,created_at")
    .eq("published", true)
    .or("artist_id.eq." + id + ",credited_profile_id.eq." + id)
    .order("created_at", { ascending: false })
    .limit(60);

  const name = artist.display_name || "Independent artist";
  const creditedWorks = (works || []).filter((work) =>
    work.credited_profile_id === id ||
    (work.artist_credit || "").trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase() ||
    (work.artist_id === id && !(work.artist_credit || "").trim())
  );
  const pieces = creditedWorks.map((work) => ({
    ...work,
    image: work.thumb_path || work.image_path
      ? db.storage.from("artworks").getPublicUrl(work.thumb_path || work.image_path).data.publicUrl
      : null,
  }));
  const forms = [...new Set([...(artist.art_forms || []), ...(artist.mediums || [])])];

  return (
    <section className={"artist-profile-page artist-theme-" + (["violet","midnight","paper","forest"].includes(artist.profile_theme || "") ? artist.profile_theme : "violet")}>
      <div className="artist-profile-hero">
        <div className="artist-profile-cover" aria-hidden="true">
          <span className="artist-cover-caption">PAULSSKETCHES · BASOTHO CREATIVE DIRECTORY</span>
          <span className="artist-cover-index">PROFILE / {id.slice(0, 6).toUpperCase()}</span>
        </div>
        <div className="artist-profile-heading">
          <div className="artist-avatar" aria-label={name + " profile initials"}>{initials(name)}</div>
          <div className="artist-profile-title">
            <span className="artist-approved-label"><span aria-hidden="true">✓</span> Approved artist{artist.role === "admin" ? " · Platform admin" : ""}</span>
            <h1>{name}</h1>
            <p>{forms.slice(0, 3).join(" · ") || "Basotho independent artist"}{artist.district ? " · " + artist.district + ", Lesotho" : " · Lesotho"}</p>
          </div>
          <div className="artist-profile-actions">
            <Link className="button" href="#artist-works">Explore artworks <span aria-hidden="true">↗</span></Link>
            <Link className="button secondary" href="/artists">All artists</Link>
          </div>
        </div>
        <div className="artist-profile-stats" aria-label="Artist profile statistics">
          <div><strong>{pieces.length}</strong><span>Published works</span></div>
          <div><strong>{forms.length}</strong><span>Art forms & mediums</span></div>
          <div><strong>{artist.district || "Lesotho"}</strong><span>Based in</span></div>
        </div>
      </div>

      <div className="artist-profile-layout">
        <main className="artist-profile-main" id="artist-works">
          <div className="artist-section-heading">
            <div><span className="section-kicker">The portfolio</span><h2>Selected works</h2></div>
            <span className="artist-work-count">{pieces.length} {pieces.length === 1 ? "piece" : "pieces"}</span>
          </div>
          {pieces.length ? (
            <div className="artist-work-grid">
              {pieces.map((work) => (
                <article className="artist-work-card" key={work.id}>
                  <Link className="artist-work-image" href={"/artwork/" + work.slug}>
                    {work.image ? <img src={work.image} alt={work.title} loading="lazy" /> : <span className="artist-work-placeholder">Original work</span>}
                    <span className="artist-work-open">View piece ↗</span>
                  </Link>
                  <div className="artist-work-meta">
                    <div><h3><Link href={"/artwork/" + work.slug}>{work.title}</Link></h3><p>{work.category}{work.medium ? " · " + work.medium : ""}</p></div>
                    <span className="artist-work-price">{work.status === "sold" ? "Sold" : work.status === "reserved" ? "Reserved" : work.price_amount != null ? (work.currency || "LSL") + " " + Number(work.price_amount).toLocaleString("en") : "Enquire"}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="artist-profile-empty"><span className="section-kicker">Portfolio in progress</span><h3>New work is on its way.</h3><p>Published artworks from this artist will appear here once they have been approved for the gallery.</p></div>
          )}
        </main>

        <aside className="artist-profile-sidebar">
          <section className="artist-about-panel">
            <span className="section-kicker">The artist</span>
            <h2>About {name}</h2>
            <p className="artist-bio">{artist.bio || "An independent creative voice contributing to the growing Basotho art community."}</p>
            {artist.district && <div className="artist-detail-row"><span>Based in</span><strong>{artist.district}, Lesotho</strong></div>}
            {forms.length > 0 && <div className="artist-tags-block"><span className="artist-detail-label">Art forms & mediums</span><div className="artist-tags">{forms.map((form) => <span key={form}>{form}</span>)}</div></div>}
            <div className="artist-social-links">
              {artist.website && <a href={artist.website} target="_blank" rel="noreferrer">Website <span aria-hidden="true">↗</span></a>}
              {artist.instagram && <a href={artist.instagram} target="_blank" rel="noreferrer">Instagram <span aria-hidden="true">↗</span></a>}
            </div>
          </section>
          <div className="artist-profile-note"><span className="section-kicker">Paulssketches</span><p>A platform for Basotho artists, makers and creative voices.</p><Link href="/discover" className="text-link">Discover the collection ↗</Link></div>
        </aside>
      </div>
    </section>
  );
}
