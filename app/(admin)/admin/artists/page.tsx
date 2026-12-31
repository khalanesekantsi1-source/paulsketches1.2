import { AdminPage } from "@/components/admin/admin-page";
import { ArtistsView } from "@/components/admin/artists-view";
import { requireAdmin } from "@/lib/admin/session";
import { isBy } from "@/lib/artists";
import { dated } from "@/lib/dates";
import { db } from "@/lib/db";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Artists");

export default async function ArtistsPage() {
  await requireAdmin();
  const [profiles, works] = await Promise.all([
    db().profiles.findMany({
      where: { role: "artist" },
      select: { id: true, display_name: true, bio: true, district: true, mediums: true, art_forms: true, approved: true, rejected_at: true, rejection_reason: true, created_at: true },
      orderBy: { created_at: "desc" },
      take: 500,
    }),
    db().artworks.findMany({ where: { published: true }, select: { artist_id: true, artist_credit: true, credited_profile_id: true } }),
  ]);
  const artists = profiles.map(dated).map((artist) => ({
    id: artist.id,
    name: artist.display_name.trim() || "Unnamed artist",
    bio: artist.bio?.trim() || null,
    district: artist.district,
    makes: [...new Set([...artist.art_forms, ...artist.mediums])].join(", "),
    approved: artist.approved,
    turnedDown: artist.rejected_at !== null,
    note: artist.rejection_reason,
    joined: artist.created_at,
    pieces: works.filter((work) => isBy(artist, work)).length,
  }));
  return (
    <AdminPage title="Artists" description="Approve new artists so they can send in work and appear on the site, or tell them why not yet.">
      <ArtistsView artists={artists} />
    </AdminPage>
  );
}
