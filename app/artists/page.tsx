import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function ArtistsPage() {
  const db = await createClient();
  let artists: any[] = [];
  if (db) {
    const { data } = await db
      .from("profiles")
      .select("id,display_name,bio,district,mediums,art_forms,instagram,website,role")
      .eq("approved", true)
      .in("role", ["artist", "admin"])
      .order("display_name");
    artists = data || [];
  }

  return (
    <section className="artists-directory-page">
      <div className="directory-intro">
        <div className="section-kicker">The creative community · Lesotho</div>
        <h1 className="page-heading">Meet the <span style={{ color: "#a66aff" }}>artists.</span></h1>
        <p>Discover the people, practices and creative voices shaping art and culture across Lesotho. Every profile shown here belongs to an approved artist on Pauls Sketches.</p>
      </div>
      {artists.length ? (
        <div className="artist-directory-grid">
          {artists.map((artist) => {
            const forms = [...new Set([...(artist.art_forms || []), ...(artist.mediums || [])])];
            return (
              <Link className="artist-directory-card" key={artist.id} href={"/artists/" + artist.id}>
                <span className="mono">VERIFIED ARTIST{artist.role === "admin" ? " · PLATFORM ADMIN" : ""} · {artist.district || "LESOTHO"}</span>
                <h2>{artist.display_name || "Independent artist"}</h2>
                <p>{artist.bio || "Artist profile. Explore their published portfolio and creative practice."}</p>
                <span className="mono">{forms.length ? forms.join(" · ") : "CREATIVE PRACTICE"}</span>
                <div style={{ marginTop: 22, color: "#b98aff", fontSize: 12, fontWeight: 700 }}>VIEW ARTIST PROFILE ↗</div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">Approved artist profiles will appear here as the community grows. Artist applications are reviewed before profiles are published.</div>
      )}
    </section>
  );
}
