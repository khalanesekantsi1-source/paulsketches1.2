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
  image_path: true, thumb_path: true, created_at: true, description: true, width_cm: true, height_cm: true, price_amount: true, review_note: true,
  credited_profile: { select: { display_name: true } },
} as const;

/** Numbers with decimals come from the database as objects, which can’t travel to the browser. */
const plain = (value: unknown) => (value === null ? null : Number(value));

export default async function ArtworksPage() {
  await requireAdmin();
  const newest = { select: FIELDS, orderBy: { created_at: "desc" } } as const;
  const [waiting, published, turnedDown, artists, views, files] = await Promise.all([
    db().artworks.findMany({ ...newest, where: { published: false, moderation_status: { not: "rejected" } }, take: 100 }),
    db().artworks.findMany({ ...newest, where: { published: true }, take: 500 }),
    db().artworks.findMany({ ...newest, where: { published: false, moderation_status: "rejected" }, take: 100 }),
    db().profiles.findMany({ where: { role: "artist", approved: true }, select: { id: true, display_name: true }, orderBy: { display_name: "asc" } }),
    db().art_views.groupBy({ by: ["artwork_id"], where: { created_at: { gte: startOf(lastDays(30)[0]) } }, _count: true }),
    createClient(),
  ]);
  const counts = new Map(views.map((view) => [view.artwork_id, view._count]));
  const withPicture = (rows: typeof published) =>
    rows.map(dated).map(({ image_path, thumb_path, credited_profile, review_note, ...work }) => ({
      ...work,
      width_cm: plain(work.width_cm),
      height_cm: plain(work.height_cm),
      price_amount: plain(work.price_amount),
      profileName: credited_profile?.display_name.trim() ?? null,
      note: review_note,
      picture: files ? files.storage.from("artworks").getPublicUrl(thumb_path || image_path).data.publicUrl : null,
      views: counts.get(work.id) ?? 0,
    }));

  return (
    <AdminPage title="Artworks" description="Choose where new pieces hang, and correct or take down the ones on show.">
      <ArtworksView
        waiting={withPicture(waiting)}
        published={withPicture(published)}
        turnedDown={withPicture(turnedDown)}
        artists={artists.map((artist) => ({ id: artist.id, name: artist.display_name.trim() || "Unnamed artist" }))}
      />
    </AdminPage>
  );
}
