import { AdminPage } from "@/components/admin/admin-page";
import { ArtworksView } from "@/components/admin/artworks-view";
import { lastDays, startOf } from "@/lib/admin/analytics";
import { requireAdmin } from "@/lib/admin/session";
import { dated } from "@/lib/dates";
import { db } from "@/lib/db";
import { privatePage } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

export const metadata = privatePage("Artworks");

const FIELDS = {
  id: true, title: true, slug: true, artist_credit: true, credited_profile_id: true, room: true, slot: true, category: true, medium: true, status: true,
  image_path: true, thumb_path: true, created_at: true,
} as const;

export default async function ArtworksPage() {
  await requireAdmin();
  const newest = { select: FIELDS, orderBy: { created_at: "desc" } } as const;
  const [waiting, published, artists, views, files] = await Promise.all([
    db().artworks.findMany({ ...newest, where: { published: false }, take: 100 }),
    db().artworks.findMany({ ...newest, where: { published: true }, take: 500 }),
    db().profiles.findMany({ where: { role: "artist", approved: true }, select: { id: true, display_name: true }, orderBy: { display_name: "asc" } }),
    db().art_views.groupBy({ by: ["artwork_id"], where: { created_at: { gte: startOf(lastDays(30)[0]) } }, _count: true }),
    createClient(),
  ]);
  const counts = new Map(views.map((view) => [view.artwork_id, view._count]));
  const withPicture = (rows: typeof published) =>
    rows.map(dated).map(({ image_path, thumb_path, ...work }) => ({
      ...work,
      picture: files ? files.storage.from("artworks").getPublicUrl(thumb_path || image_path).data.publicUrl : null,
      views: counts.get(work.id) ?? 0,
    }));

  return (
    <AdminPage title="Artworks" description="Choose where new pieces hang, and take down pieces that shouldn’t be on show.">
      <ArtworksView
        waiting={withPicture(waiting)}
        published={withPicture(published)}
        artists={artists.map((artist) => ({ id: artist.id, name: artist.display_name.trim() || "Unnamed artist" }))}
      />
    </AdminPage>
  );
}
