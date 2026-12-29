import type { SupabaseClient } from "@supabase/supabase-js";
import photoUrl from "../photos";
import type { GalleryWork, RoomId } from "./types";

const COLUMNS =
  "id,slug,title,artist_credit,credited_profile_id,category,medium,width_cm,height_cm,status,room,slot,image_path,description,price_amount,currency,artist_id";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

function centimetres(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Tidies a database row. `names` holds approved artists' names by profile id. */
export function toWork(row: Record<string, unknown>, names: Record<string, string>): GalleryWork {
  const room = Number(row.room);
  const credited = text(row.credited_profile_id);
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
    description: text(row.description),
    price: row.price_amount === null || row.price_amount === undefined ? null : Number(row.price_amount),
    currency: text(row.currency) ?? "LSL",
    artistId: text(row.artist_id),
    profileId: credited && names[credited] ? credited : null,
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

/** What changed about works already hung. Where they hang, and which are hung, waits for the next visit. */
export function withNews(hung: GalleryWork[], latest: GalleryWork[]): GalleryWork[] {
  return hung.map((work) => {
    const news = latest.find((each) => each.id === work.id);
    if (!news) return work;
    const { room, slot, widthCm, heightCm, imagePath } = work;
    return { ...news, room, slot, widthCm, heightCm, imagePath };
  });
}

/** An artwork image as the artist uploaded it. */
export function originalUrl(path: string): string {
  const file = path.split("/").map(encodeURIComponent).join("/");
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/artworks/${file}`;
}

export const imageUrl = (path: string, width: 640 | 1080 | 2048): string => photoUrl({ src: originalUrl(path), width });
