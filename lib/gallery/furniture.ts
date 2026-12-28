import type { Point, Pose } from "./plan";

export type FurnitureKind = "bench" | "armchair" | "horse" | "plant-tall" | "plant-low";

/** Everywhere within `reach` of the line from `a` to `b`: the furniture plus room for a person beside it. */
export type Block = { a: Point; b: Point; reach: number };

/** `heading` is the way someone using it would face. */
export type Furniture = Pose & { kind: FurnitureKind; block?: Block };

const SLACK = 0.08;
/** Furniture farther than this from the straight way is never on the way round. */
const NEARBY = 3;

const length = (x: number, z: number) => Math.hypot(x, z);

function closestOnLine({ a, b }: Block, p: Point): Point {
  const dx = b.x - a.x, dz = b.z - a.z;
  const along = dx || dz ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))) : 0;
  return { x: a.x + dx * along, z: a.z + dz * along };
}

export function isBlocked(blocks: Block[], p: Point): boolean {
  return blocks.some((block) => {
    const near = closestOnLine(block, p);
    return length(p.x - near.x, p.z - near.z) < block.reach - 1e-4;
  });
}

/** Places just outside whatever is in the way at `p`, best first. */
export function besideBlocks(blocks: Block[], p: Point): Point[] {
  return blocks.filter((block) => isBlocked([block], p)).flatMap((block) => {
    const near = closestOnLine(block, p);
    const out = length(p.x - near.x, p.z - near.z);
    const straight = out > 1e-6 ? Math.atan2(p.x - near.x, p.z - near.z) : 0;
    const around = Array.from({ length: 24 }, (_, i) => straight + (i * Math.PI) / 12);
    const places = [near, block.a, block.b].flatMap((from) =>
      around.map((angle) => ({ x: from.x + Math.sin(angle) * block.reach, z: from.z + Math.cos(angle) * block.reach })));
    return places.sort((q, r) => length(q.x - p.x, q.z - p.z) - length(r.x - p.x, r.z - p.z));
  });
}

/** Four points around a block. Walking from each to the next goes round it. */
function corners({ a, b, reach }: Block): Point[] {
  const span = length(b.x - a.x, b.z - a.z);
  const along = span ? { x: (b.x - a.x) / span, z: (b.z - a.z) / span } : { x: 1, z: 0 };
  const r = reach + SLACK;
  return [[a, -1], [b, 1]].flatMap(([end, sign]) => [-1, 1].map((side) => ({
    x: (end as Point).x + along.x * r * (sign as number) - along.z * r * side,
    z: (end as Point).z + along.z * r * (sign as number) + along.x * r * side,
  })));
}

/** The shortest way round everything between two places, without the places themselves. */
export function wayRound(blocks: Block[], from: Point, to: Point, isClear: (a: Point, b: Point) => boolean): Point[] {
  const near = blocks.filter(({ a }) => {
    const beside = closestOnLine({ a: from, b: to, reach: 0 }, a);
    return length(beside.x - a.x, beside.z - a.z) < NEARBY;
  });
  const points = [from, ...near.flatMap(corners), to];
  const last = points.length - 1;
  const best = points.map((_, i) => (i ? Infinity : 0));
  const came = points.map(() => -1);
  const left = new Set(points.keys());
  while (left.size) {
    const at = [...left].reduce((a, b) => (best[b] < best[a] ? b : a));
    if (at === last || best[at] === Infinity) break;
    left.delete(at);
    for (const next of left) {
      const total = best[at] + length(points[next].x - points[at].x, points[next].z - points[at].z);
      if (total < best[next] && isClear(points[at], points[next])) {
        best[next] = total;
        came[next] = at;
      }
    }
  }
  const path: Point[] = [];
  for (let at = came[last]; at > 0; at = came[at]) path.unshift(points[at]);
  return path;
}
