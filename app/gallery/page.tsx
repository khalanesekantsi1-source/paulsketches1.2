import Link from "next/link";
import GalleryFrame from "./gallery-frame";

export default async function GalleryPage() {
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
      </div>
      <div className="gallery-bottom">
        <span>Painting · Drawing · Sculpture · Textiles · Photography · Craft · Digital</span>
        <Link href="/artists">Meet the artists ↗</Link>
      </div>
      <div className="gallery-contact">
        <span className="gallery-contact-label">Contact</span>
        <a href="tel:+26662066874">+266 62066874</a>
        <a href="mailto:khalanesekantsi1@gmail.com">khalanesekantsi1@gmail.com</a>
      </div>
    </section>
  );
}
