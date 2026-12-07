import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import GalleryFrame from "./gallery-frame";

export default async function GalleryPage() {
  const db = await createClient();
  let workCount = 0;
  let artistCount = 0;
  if (db) {
    const [{ count: works }, { count: artists }] = await Promise.all([
      db.from("artworks").select("id", { count: "exact", head: true }).eq("published", true),
      db.from("profiles").select("id", { count: "exact", head: true }).eq("approved", true),
    ]);
    workCount = works || 0;
    artistCount = artists || 0;
  }

  return (
    <section className="gallery-page">
      <div className="gallery-heading">
        <div>
          <div className="section-kicker">Paulssketches · Basotho visual arts</div>
          <h1>Walk into the <em>work.</em></h1>
          <p>Explore original work by Basotho artists across many forms, materials and traditions.</p>
        </div>
        <form className="gallery-search" action="/discover">
          <label className="sr-only" htmlFor="gallery-search">Search the collection</label>
          <input id="gallery-search" type="search" name="q" placeholder="Search art, artists or materials" />
          <button aria-label="Search">Search ↗</button>
        </form>
      </div>
      <div className="gallery-stage">
        <GalleryFrame
          supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
          publishableKey={process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ""}
        />
        <aside className="gallery-card">
          <span className="mono">THE LIVING COLLECTION</span>
          <h2>Made here.<br/><em>Seen everywhere.</em></h2>
          <p>Every approved artwork lives in the same collection: here in the gallery, in search, and in the artist studio.</p>
          <div className="gallery-stats">
            <span><b>{workCount}</b> approved works</span>
            <span><b>{artistCount}</b> artists</span>
          </div>
          <div className="gallery-card-actions">
            <Link href="/discover">Browse the collection ↗</Link>
            <Link href="/sign-in">Artist studio ↗</Link>
          </div>
        </aside>
      </div>
      <div className="gallery-bottom">
        <span>Painting · Drawing · Sculpture · Textiles · Photography · Craft · Digital</span>
        <Link href="/artists">Meet the artists ↗</Link>
      </div>
    </section>
  );
}
