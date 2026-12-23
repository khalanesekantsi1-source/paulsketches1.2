import Link from "next/link";

const sampleWorks = [
  { title: "Mountain Memory", category: "Charcoal · Portraiture", price: "LSL 1,500", style: "portrait" },
  { title: "Maseru After Rain", category: "Mixed media · Landscape", price: "LSL 2,000", style: "landscape" },
  { title: "The Quiet Crown", category: "Painting · Contemporary", price: "LSL 2,500", style: "abstract" },
];

export default function ArtistProfilePreviewPage() {
  return (
    <section className="artist-profile-page">
      <div className="artist-profile-hero">
        <div className="artist-profile-cover" aria-hidden="true"><span className="artist-cover-caption">PAULSSKETCHES · DESIGN PREVIEW</span><span className="artist-cover-index">SAMPLE PROFILE</span></div>
        <div className="artist-profile-heading">
          <div className="artist-avatar">DA</div>
          <div className="artist-profile-title"><span className="artist-approved-label"><span>✓</span> Approved artist</span><h1>Demo Artist</h1><p>Visual Artist · Maseru, Lesotho</p></div>
          <div className="artist-profile-actions"><Link className="button" href="#artist-works">Explore artworks ↗</Link><Link className="button secondary" href="/artists">All artists</Link></div>
        </div>
        <div className="artist-profile-stats"><div><strong>12</strong><span>Published works</span></div><div><strong>4</strong><span>Art forms & mediums</span></div><div><strong>Maseru</strong><span>Based in</span></div></div>
      </div>
      <div className="artist-profile-layout">
        <main className="artist-profile-main" id="artist-works">
          <div className="artist-section-heading"><div><span className="section-kicker">The portfolio</span><h2>Selected works</h2></div><span className="artist-work-count">12 pieces</span></div>
          <div className="artist-work-grid">
            {sampleWorks.map((work) => <article className="artist-work-card" key={work.title}><div className={"artist-work-image artist-preview-art " + work.style}><span className="artist-preview-art-label">{work.title}</span></div><div className="artist-work-meta"><div><h3>{work.title}</h3><p>{work.category}</p></div><span className="artist-work-price">{work.price}</span></div></article>)}
          </div>
        </main>
        <aside className="artist-profile-sidebar">
          <section className="artist-about-panel"><span className="section-kicker">The artist</span><h2>About Demo Artist</h2><p className="artist-bio">A Basotho visual artist exploring identity, memory and the landscapes of Lesotho through drawing, painting and mixed media. This sample biography will be replaced by each approved artist’s own profile information.</p><div className="artist-detail-row"><span>Based in</span><strong>Maseru, Lesotho</strong></div><div className="artist-tags-block"><span className="artist-detail-label">Art forms & mediums</span><div className="artist-tags"><span>Charcoal</span><span>Painting</span><span>Mixed media</span><span>Portraiture</span></div></div><div className="artist-social-links"><a href="#artist-works">Website ↗</a><a href="#artist-works">Instagram ↗</a></div></section>
          <div className="artist-profile-note"><span className="section-kicker">Paulssketches</span><p>A platform for Basotho artists, makers and creative voices.</p><Link href="/discover" className="text-link">Discover the collection ↗</Link></div>
        </aside>
      </div>
      <p className="artist-preview-disclaimer">Design preview only · Sample artist and artwork details are illustrative and are not saved to your database.</p>
    </section>
  );
}
