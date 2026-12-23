import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const categories = [
  "Painting",
  "Drawing",
  "Sculpture",
  "Ceramics & pottery",
  "Textiles & weaving",
  "Crafts & applied art",
  "Photography",
  "Digital art",
  "Printmaking",
  "Mixed media",
  "Installation",
  "Other",
];

function EmptyGallery({ filtered }: { filtered: boolean }) {
  return (
    <section className="discover-empty" aria-labelledby="discover-empty-title">
      <div className="discover-empty-art" aria-hidden="true">
        <span className="discover-wall-label">A space for what comes next</span>
        <div className="discover-frame discover-frame-one"><span /></div>
        <div className="discover-frame discover-frame-two"><span /></div>
        <div className="discover-frame discover-frame-three"><span /></div>
        <div className="discover-gallery-plinth" />
      </div>
      <div className="discover-empty-copy">
        <span className="section-kicker">{filtered ? "Refine your search" : "The collection begins with you"}</span>
        <h2 id="discover-empty-title">
          {filtered ? "No artworks found for these filters." : "No artworks yet — be the first to share your work"}
        </h2>
        <p>
          {filtered
            ? "Try another title, art form or material, or clear your filters to explore the full collection."
            : "Approved submissions will appear here and in the 3D gallery."}
        </p>
        <div className="discover-empty-actions">
          {filtered ? (
            <Link className="button" href="/discover">Clear filters <span aria-hidden="true">→</span></Link>
          ) : (
            <Link className="button" href="/studio">Submit your work <span aria-hidden="true">→</span></Link>
          )}
          {filtered && <Link className="discover-text-link" href="/studio">Are you an artist? Submit your work</Link>}
        </div>
      </div>
    </section>
  );
}

function ArtworkSkeletons() {
  return (
    <section className="discover-preview" aria-label="Preview of the artwork collection layout">
      <div className="discover-preview-heading">
        <span className="section-kicker">A glimpse of the collection</span>
        <p>Artwork cards will appear here as submissions are approved.</p>
      </div>
      <div className="discover-skeleton-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div className="discover-skeleton-card" key={item}>
            <div className={`discover-skeleton-image discover-skeleton-image-${item + 1}`}>
              <span className="discover-skeleton-mark" />
            </div>
            <div className="discover-skeleton-lines">
              <span className="discover-skeleton-title" />
              <span className="discover-skeleton-artist" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; medium?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || "").trim().slice(0, 120);
  const category = params.category || "";
  const medium = params.medium || "";
  const hasFilters = Boolean(query || category || medium);
  const db = await createClient();
  let rows: any[] = [];

  if (db) {
    if (query) await db.from("art_searches").insert({ query, category: category || null });
    let q = db
      .from("artworks")
      .select("id,title,slug,category,medium,description,image_path,thumb_path,status,artist_id,artist_credit")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(60);

    if (query) q = q.ilike("title", "%" + query + "%");
    if (category) q = q.eq("category", category);
    if (medium) q = q.ilike("medium", "%" + medium + "%");
    const { data } = await q;
    rows = data || [];
  }

  return (
    <section className="page-shell discover-page">
      <div className="page-intro discover-intro">
        <div className="section-kicker">Basotho visual arts & crafts</div>
        <h1 className="page-heading">Discover the<br /><em>collection.</em></h1>
        <p>Explore paintings, drawings, sculpture, textiles, ceramics, photography, digital art and more.</p>
      </div>

      <form className="discover-filters" action="/discover" role="search">
        <label className="discover-search-field">
          <span className="sr-only">Search artworks</span>
          <input
            name="q"
            type="search"
            placeholder="Search artwork titles, artists or materials"
            defaultValue={query}
          />
        </label>
        <label className="discover-category-field">
          <span className="sr-only">Filter by art form</span>
          <select name="category" defaultValue={category}>
            <option value="">All art forms</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        {(Boolean(query) || Boolean(medium)) && (
          <label className="discover-medium-field">
            <span className="sr-only">Filter by material or medium</span>
            <input
              name="medium"
              placeholder="Material or medium"
              defaultValue={medium}
            />
          </label>
        )}
        <button className="button discover-submit" type="submit">Search <span aria-hidden="true">→</span></button>
        {hasFilters && <Link className="discover-clear" href="/discover">Clear filters</Link>}
      </form>

      {rows.length > 0 ? (
        <div className="art-grid discover-results">
          {rows.map((artwork) => {
            const image = artwork.thumb_path && db
              ? db.storage.from("artworks").getPublicUrl(artwork.thumb_path).data.publicUrl
              : null;
            return (
              <article className="art-card" key={artwork.id}>
                <Link
                  className="art-image"
                  href={"/gallery#piece=" + encodeURIComponent(artwork.slug)}
                  aria-label={"View " + artwork.title + " in the 3D gallery"}
                >
                  {image ? <img src={image} alt={artwork.title} /> : <div className="art-placeholder">Original work</div>}
                </Link>
                <div className="art-meta">
                  <div>
                    <h3><Link href={"/artwork/" + artwork.slug}>{artwork.title}</Link></h3>
                    <p>
                      {artwork.category}
                      {artwork.medium ? " · " + artwork.medium : ""}
                      {artwork.artist_credit ? " · by " + artwork.artist_credit : ""}
                    </p>
                  </div>
                  <span className="art-price">
                    {artwork.status === "sold" ? "Sold" : artwork.status === "reserved" ? "Reserved" : "View in 3D ↗"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <>
          <EmptyGallery filtered={hasFilters} />
          <ArtworkSkeletons />
        </>
      )}
    </section>
  );
}
