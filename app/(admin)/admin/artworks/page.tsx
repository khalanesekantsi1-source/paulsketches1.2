import { AdminPage, LoadProblem } from "@/components/admin/admin-page";
import { ArtworksView } from "@/components/admin/artworks-view";
import { lastDays, startOf } from "@/lib/admin/analytics";
import { allRows } from "@/lib/admin/rows";
import { requireAdmin } from "@/lib/admin/session";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Artworks");

const FIELDS = "id,title,slug,artist_credit,credited_profile_id,room,slot,category,medium,status,image_path,thumb_path,created_at";

export default async function ArtworksPage() {
  const { db } = await requireAdmin();
  const since = startOf(lastDays(30)[0]);
  const [waiting, published, artists, views] = await Promise.all([
    db.from("artworks").select(FIELDS).eq("published", false).order("created_at", { ascending: false }).limit(100),
    db.from("artworks").select(FIELDS).eq("published", true).order("created_at", { ascending: false }).limit(500),
    db.from("profiles").select("id,display_name").eq("role", "artist").eq("approved", true).order("display_name"),
    allRows<{ artwork_id: string }>((from, to) =>
      db.from("art_views").select("artwork_id").gte("created_at", since).order("created_at").order("id").range(from, to)),
  ]);
  const counts = Map.groupBy(views.rows, (view) => view.artwork_id);
  const withPicture = (rows: typeof published.data) =>
    (rows ?? []).map(({ image_path, thumb_path, ...work }) => {
      const path = thumb_path || image_path;
      return { ...work, picture: path ? db.storage.from("artworks").getPublicUrl(path).data.publicUrl : null, views: counts.get(work.id)?.length ?? 0 };
    });

  return (
    <AdminPage title="Artworks" description="Choose where new pieces hang, and take down pieces that shouldn’t be on show.">
      <LoadProblem errors={[waiting, published, artists].flatMap((answer) => answer.error?.message ?? []).concat(views.error ?? [])} />
      <ArtworksView
        waiting={withPicture(waiting.data)}
        published={withPicture(published.data)}
        artists={(artists.data ?? []).map((artist) => ({ id: artist.id, name: artist.display_name?.trim() || "Unnamed artist" }))}
      />
    </AdminPage>
  );
}
