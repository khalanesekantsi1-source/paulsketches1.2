import type { GalleryWork } from "./types";

const AGAIN_AFTER_MS = 30 * 60_000;
const VIEWER_KEY = "ps_vk";

/** Counts a look at a piece, at most once every 30 minutes and never for the artist's own work. */
export function viewCounter(save: (artworkId: string) => Promise<unknown>, now: () => number = Date.now) {
  const counted = new Map<string, number>();
  return (work: Pick<GalleryWork, "id" | "artistId" | "isCopy">, visitorId: string | null) => {
    if (work.isCopy || (visitorId && visitorId === work.artistId)) return;
    const last = counted.get(work.id);
    if (last !== undefined && now() - last < AGAIN_AFTER_MS) return;
    counted.set(work.id, now());
    save(work.id).catch(() => {});
  };
}

/** A random key kept in this browser, so repeat visits can be told apart without knowing who anyone is. */
export function viewerKey(): string {
  try {
    const known = localStorage.getItem(VIEWER_KEY);
    if (known) return known;
    const made = crypto.randomUUID();
    localStorage.setItem(VIEWER_KEY, made);
    return made;
  } catch {
    return "anon";
  }
}
