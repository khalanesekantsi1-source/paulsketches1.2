import type { SupabaseClient } from "@supabase/supabase-js";
import type { GalleryWork, RoomId } from "./types";

const COLUMNS =
  "id,slug,title,artist_credit,credited_profile_id,category,medium,width_cm,height_cm,status,room,slot,image_path";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

function centimetres(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Tidies a database row. `names` holds approved artists' names by profile id. */
export function toWork(row: Record<string, unknown>, names: Record<string, string>): GalleryWork {
  const room = Number(row.room);
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: text(row.title) ?? "Untitled",
    artistName: text(row.artist_credit) ?? names[String(row.credited_profile_id)] ?? "Basotho artist",
    category: text(row.category),
    medium: text(row.medium),
    widthCm: centimetres(row.width_cm),
    heightCm: centimetres(row.height_cm),
    status: text(row.status) ?? "available",
    room: ([1, 2, 3].includes(room) ? room : 0) as RoomId,
    slot: row.slot === null || row.slot === undefined ? null : Number(row.slot),
    imagePath: text(row.image_path),
    isCopy: false,
  };
}

export async function loadWorks(db: SupabaseClient): Promise<{ works: GalleryWork[]; failed: boolean }> {
  const [artworks, profiles] = await Promise.all([
    db.from("artworks").select(COLUMNS).eq("published", true),
    db.from("profiles").select("id,display_name").eq("approved", true),
  ]);
  if (artworks.error || !artworks.data) return { works: [], failed: true };
  const names = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.display_name]));
  return { works: artworks.data.map((row) => toWork(row, names)), failed: false };
}

/** An artwork image, resized and compressed by Next's image optimiser. */
export function imageUrl(path: string, width: 1080 | 2048): string {
  const file = path.split("/").map(encodeURIComponent).join("/");
  const source = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/artworks/${file}`;
  return `/_next/image?url=${encodeURIComponent(source)}&w=${width}&q=75`;
}
