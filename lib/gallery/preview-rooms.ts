import type { GalleryWork } from "./types";

const COPIES = [[1, 7], [2, 12], [3, 19]] as const;

/**
 * On a developer's machine, fills empty rooms with copies of published works so
 * they can be judged. Pass NODE_ENV: live and preview builds are "production".
 */
export function withPreviewRooms(works: GalleryWork[], env: string | undefined): GalleryWork[] {
  if (env !== "development" || !works.length) return works;
  const isDrawing = (work: GalleryWork) => work.category === "Drawing";
  const sources = [...works.filter(isDrawing), ...works.filter((work) => !isDrawing(work))];
  let next = 0;
  const copies = COPIES.flatMap(([room, count]) =>
    works.some((work) => work.room === room)
      ? []
      : Array.from({ length: count }, (_, slot): GalleryWork => {
          const source = sources[next++ % sources.length];
          return { ...source, id: `${source.id}-copy-${room}-${slot}`, slug: `${source.slug}~${room}-${slot}`, room, slot, isCopy: true };
        }),
  );
  return [...works, ...copies];
}

/** The database id of a work, or of the work it copies. */
export function sourceId(work: Pick<GalleryWork, "id" | "isCopy">): string {
  return work.isCopy ? work.id.slice(0, work.id.lastIndexOf("-copy-")) : work.id;
}

/** The slug of the work's own page. Copies carry a marked slug so each can be visited separately. */
export function pageSlug(work: Pick<GalleryWork, "slug" | "isCopy">): string {
  return work.isCopy ? work.slug.slice(0, work.slug.lastIndexOf("~")) : work.slug;
}
