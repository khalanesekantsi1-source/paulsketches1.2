import type { GalleryWork, Size, Wall } from "./types";

export const SECTION_LENGTH = 7;
export const ROOM_SIZE = 12;

const REAL_SIZE_FACTOR = 1.8;
const DEFAULT_LONGEST_CM = 60;
const DEFAULT_ASPECT = 3 / 4;
const MAX_WIDTH = 2.2;
const MAX_HEIGHT = 2.4;
const GAP = 0.3;

const LONG_WALL = 11.2;
const FRONT_WALL = 4.4;
const LONG_WALL_WORKS = 6;
const FRONT_WALL_WORKS = 3;
const CLOCKWISE: Wall[] = ["back", "right", "frontRight", "frontLeft", "left"];

const usable = (value: number | null): value is number => value !== null && Number.isFinite(value) && value > 0;

/** Seven-metre sections the corridor needs: at least 3, at most 7. */
export function sectionsFor(count: number): number {
  return Math.min(7, Math.max(3, Math.ceil(count / 2)));
}

/** `aspect` is the image's width over height, or null until it has loaded. */
export function sizeOnWall(work: Pick<GalleryWork, "widthCm" | "heightCm">, aspect: number | null): Size {
  const { widthCm, heightCm } = work;
  const entered = usable(widthCm) && usable(heightCm) ? widthCm / heightCm : DEFAULT_ASPECT;
  const shape = usable(aspect) ? aspect : entered;
  const longestCm = Math.max(usable(widthCm) ? widthCm : 0, usable(heightCm) ? heightCm : 0) || DEFAULT_LONGEST_CM;
  const longest = (longestCm / 100) * REAL_SIZE_FACTOR;
  const width = shape >= 1 ? longest : longest * shape;
  const height = shape >= 1 ? longest / shape : longest;
  const fit = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height);
  return { width: width * fit, height: height * fit };
}

/** Evenly spread along the corridor, left wall first. `s` is metres along it, `side` 1 is the right wall. */
export function corridorSpots(count: number): { s: number; side: -1 | 1 }[] {
  const length = sectionsFor(count) * SECTION_LENGTH;
  return Array.from({ length: count }, (_, i) => ({ s: (length * (i + 0.5)) / count, side: i % 2 ? 1 : -1 }));
}

function worksPerWall(count: number): Record<Wall, number> {
  const walls: Record<Wall, number> = { back: 0, right: 0, frontRight: 0, frontLeft: 0, left: 0 };
  const long: Wall[] = ["back", "right", "left"];
  const front: Wall[] = ["frontRight", "frontLeft"];
  const onLong = Math.min(count, long.length * LONG_WALL_WORKS);
  const onFront = Math.min(count - onLong, front.length * FRONT_WALL_WORKS);
  for (let i = 0; i < onLong; i++) walls[long[i % long.length]]++;
  for (let i = 0; i < onFront; i++) walls[front[i % front.length]]++;
  // More than a room should hold: hang them closer together rather than drop any.
  for (let i = 0; i < count - onLong - onFront; i++) walls[long[i % long.length]]++;
  return walls;
}

/** Clockwise from the wall opposite the door. `x` is metres right of the wall's centre, facing it. */
export function roomSpots(sizes: Size[]): { wall: Wall; x: number; scale: number }[] {
  const counts = worksPerWall(sizes.length);
  const spots: { wall: Wall; x: number; scale: number }[] = [];
  let next = 0;
  for (const wall of CLOCKWISE) {
    const works = sizes.slice(next, next + counts[wall]);
    next += works.length;
    if (!works.length) continue;
    const length = wall === "frontLeft" || wall === "frontRight" ? FRONT_WALL : LONG_WALL;
    const total = works.reduce((sum, size) => sum + size.width, 0);
    const scale = Math.min(1, (length - GAP * (works.length + 1)) / total);
    const gap = (length - total * scale) / (works.length + 1);
    let edge = -length / 2;
    for (const size of works) {
      const width = size.width * scale;
      spots.push({ wall, x: edge + gap + width / 2, scale });
      edge += gap + width;
    }
  }
  return spots;
}

const MOST_EASELS = 3;
const EASEL_WIDTH = 1.1;
const EASEL_HEIGHT = 1.2;

/** How many of a room's works stand on easels. The walls come first, so there is never an easel without a work. */
export function onEasels(count: number): number {
  return Math.min(MOST_EASELS, Math.max(0, Math.floor((count - 1) / 2)));
}

export function sizeOnEasel({ width, height }: Size): Size {
  const fit = Math.min(1, EASEL_WIDTH / width, EASEL_HEIGHT / height);
  return { width: width * fit, height: height * fit };
}

/** Slot order, with unplaced works last. */
export function inOrder(works: GalleryWork[]): GalleryWork[] {
  return [...works].sort((a, b) => (a.slot ?? Infinity) - (b.slot ?? Infinity) || 0);
}

export function isRoomOpen(count: number): boolean {
  return count > 0;
}
