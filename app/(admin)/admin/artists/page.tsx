import { AdminPage, LoadProblem } from "@/components/admin/admin-page";
import { ArtistsView } from "@/components/admin/artists-view";
import { requireAdmin } from "@/lib/admin/session";
import { isBy } from "@/lib/artists";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Artists");

export default async function ArtistsPage() {
  const { db } = await requireAdmin();
  const [profiles, works, rejectionMeta] = await Promise.all([
    db.from("profiles")
      .select("id,display_name,bio,district,mediums,art_forms,approved,created_at")
      .eq("role", "artist")
      .order("created_at", { ascending: false })
      .limit(500),
    db.from("artworks").select("artist_id,artist_credit,credited_profile_id").eq("published", true).limit(1000),
    db.from("profiles").select("id,rejected_at,rejection_reason").eq("role", "artist").not("rejected_at", "is", null).limit(500),
  ]);
  const rejectionById = new Map((rejectionMeta.data ?? []).map((item) => [item.id, item]));
  const artists = (profiles.data ?? []).map((artist) => ({
    id: artist.id,
    name: artist.display_name?.trim() || "Unnamed artist",
    bio: artist.bio?.trim() || null,
    district: artist.district,
    makes: [...new Set([...(artist.art_forms ?? []), ...(artist.mediums ?? [])])].join(", "),
    approved: artist.approved,
    joined: artist.created_at,
    pieces: (works.data ?? []).filter((work) => isBy(artist, work)).length,
    rejectedAt: rejectionById.get(artist.id)?.rejected_at ?? null,
    rejectionReason: rejectionById.get(artist.id)?.rejection_reason ?? null,
  }));
  return (
    <AdminPage title="Artists" description="Approve new artists so they can send in work and appear on the site.">
      <LoadProblem errors={[profiles, works].flatMap((answer) => answer.error?.message ?? [])} />
      <ArtistsView artists={artists} />
    </AdminPage>
  );
}
