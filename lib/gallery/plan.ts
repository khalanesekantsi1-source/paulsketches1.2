import { corridorSpots, inOrder, isRoomOpen, onEasels, ROOM_SIZE, roomSpots, SECTION_LENGTH, sectionsFor, sizeOnEasel, sizeOnWall } from "./layout";
import { besideBlocks, isBlocked, wayRound, type Block, type Furniture } from "./furniture";
import type { GalleryWork, Size, Wall } from "./types";

/** Metres on the floor, seen from above. The visitor starts at the origin facing -z. */
export type Point = { x: number; z: number };
/** `heading` is radians clockwise from -z. */
export type Pose = Point & { heading: number };

export type Hung = {
  work: GalleryWork;
  size: Size;
  /** On the wall surface, or where the easel holds it. */
  at: Point;
  /** Height of the centre. */
  y: number;
  /** The direction the artwork looks. */
  facing: number;
  /** Where to stand to view it. */
  stand: Point;
  /** The floor an easel takes up, for works that stand on one. */
  easel?: Block;
};

export type Room = { id: 1 | 2 | 3; open: boolean; centre: Pose; door: Point };

/** An opening between two spaces. Its heading points away from the rotunda, or out of the building. */
export type Doorway = Pose & { id: 1 | 2 | 3 | "corridor" | "entrance"; width: number; height: number };

export type Plan = {
  sections: number;
  length: number;
  end: Pose;
  rotunda: Pose;
  rooms: Room[];
  /** In visiting order. */
  hung: Hung[];
  furniture: Furniture[];
  /** Openings a visitor can go through. */
  doorways: Doorway[];
};

export type Place = 0 | 1 | 2 | 3 | "rotunda";

export const CORRIDOR_WIDTH = 7;
export const CORRIDOR_RADIUS = SECTION_LENGTH / (Math.PI / 20);
export const ROTUNDA_RADIUS = 7;
export const DOOR_WIDTH = 2.4;
/** From the rotunda's centre to the opening where the corridor meets it. */
export const ROTUNDA_MOUTH = Math.sqrt(ROTUNDA_RADIUS ** 2 - (CORRIDOR_WIDTH / 2) ** 2);
export const ROOM_DISTANCE = 14.5;
export const ENTRANCE_WIDTH = 3;
export const ENTRANCE_HEIGHT = 3.6;
const DOOR_HEIGHT = 3;
const VAULT_HEIGHT = 4.4;

const HALF_CORRIDOR = CORRIDOR_WIDTH / 2;
const HALF_ROOM = ROOM_SIZE / 2;
const FROM_WALL = 0.6;
const FROM_DOORFRAME = 0.4;
const FROM_PLINTH = 1.6;
const RING = 3.2;
const CENTRE_LINE_STEP = 3.5;
const ART_HEIGHT = 1.6;
const EASEL_ART_HEIGHT = 1.42;
/** How far a picture on an easel leans back. */
export const EASEL_LEAN = 0.12;
const FRONT_WALL_CENTRE = 3.6;
const TOLERANCE = 1e-3;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** A point relative to a pose: metres ahead of it and to its right. */
export function offsetFrom(pose: Pose, ahead: number, right = 0): Point {
  const sin = Math.sin(pose.heading), cos = Math.cos(pose.heading);
  return { x: pose.x + sin * ahead + cos * right, z: pose.z - cos * ahead + sin * right };
}

function relativeTo(pose: Pose, p: Point) {
  const sin = Math.sin(pose.heading), cos = Math.cos(pose.heading);
  const dx = p.x - pose.x, dz = p.z - pose.z;
  return { ahead: dx * sin - dz * cos, right: dx * cos + dz * sin };
}

/** `s` metres along the corridor's centre line, `offset` metres to the right of it. */
export function alongCorridor(s: number, offset = 0): Pose {
  const turn = s / CORRIDOR_RADIUS;
  const r = CORRIDOR_RADIUS - offset;
  return { x: CORRIDOR_RADIUS - r * Math.cos(turn), z: -r * Math.sin(turn), heading: turn };
}

function corridorPosition(p: Point) {
  const x = CORRIDOR_RADIUS - p.x;
  return { s: Math.atan2(-p.z, x) * CORRIDOR_RADIUS, offset: CORRIDOR_RADIUS - Math.hypot(x, p.z) };
}

/** Metres along the corridor for a point in or beside it. */
export const corridorDistance = (p: Point) => corridorPosition(p).s;

// Each walkable area returns its closest point. Together they are everywhere a visitor can stand.
type Area = (p: Point) => Point;

const box = (pose: Pose, from: number, to: number, halfWidth: number): Area => (p) => {
  const { ahead, right } = relativeTo(pose, p);
  return offsetFrom(pose, clamp(ahead, from, to), clamp(right, -halfWidth, halfWidth));
};

function areas(plan: Plan) {
  const reach = HALF_CORRIDOR - FROM_WALL;
  const corridor: Area = (p) => {
    const at = corridorPosition(p);
    const s = clamp(at.s, FROM_WALL, plan.length);
    const offset = s === at.s ? at.offset : relativeTo(alongCorridor(s), p).right;
    return alongCorridor(s, clamp(offset, -reach, reach));
  };
  const ring: Area = (p) => {
    const { ahead, right } = relativeTo(plan.rotunda, p);
    const r = Math.hypot(ahead, right);
    if (r < 1e-9) return offsetFrom(plan.rotunda, -FROM_PLINTH);
    const k = clamp(r, FROM_PLINTH, ROTUNDA_RADIUS - FROM_WALL) / r;
    return offsetFrom(plan.rotunda, ahead * k, right * k);
  };
  const mouth = box(plan.rotunda, -ROTUNDA_MOUTH, -FROM_PLINTH, reach);
  const inner = HALF_ROOM - FROM_WALL;
  const rooms = plan.rooms.filter((room) => room.open).map((room) => ({
    id: room.id,
    floor: box(room.centre, -inner, inner, inner),
    passage: box(room.centre, 6 - ROOM_DISTANCE, -inner, DOOR_WIDTH / 2 - FROM_DOORFRAME),
  }));
  return { corridor, ring, mouth, rooms };
}

const holds = (area: Area, p: Point, tolerance = TOLERANCE) => distance(area(p), p) < tolerance;

function allAreas(plan: Plan): Area[] {
  const { corridor, ring, mouth, rooms } = areas(plan);
  return [corridor, ring, mouth, ...rooms.flatMap((r) => [r.floor, r.passage])];
}

/** The entrance doors, standing open along the sides of the way in. */
const OPEN_DOORS: Block[] = [-1, 1].map((side) => ({
  a: { x: (side * ENTRANCE_WIDTH) / 2, z: -0.1 },
  b: { x: (side * ENTRANCE_WIDTH) / 2, z: -ENTRANCE_WIDTH / 2 },
  reach: 0.4,
}));

const blocksIn = (plan: Plan): Block[] => [
  ...OPEN_DOORS,
  ...[...plan.furniture.map((f) => f.block), ...plan.hung.map((h) => h.easel)].flatMap((block) => block ?? []),
];

export function canStand(plan: Plan, p: Point): boolean {
  return allAreas(plan).some((area) => holds(area, p)) && !isBlocked(blocksIn(plan), p);
}

export function nearestStand(plan: Plan, p: Point): Point {
  const all = allAreas(plan);
  const inside = (q: Point) => all.some((area) => holds(area, q));
  const best = inside(p) ? p : all.map((area) => area(p)).reduce((a, b) => (distance(b, p) < distance(a, p) ? b : a));
  const blocks = blocksIn(plan);
  const { x, z } = isBlocked(blocks, best)
    ? (besideBlocks(blocks, best).find((q) => inside(q) && !isBlocked(blocks, q)) ?? best)
    : best;
  return { x, z };
}

export function placeAt(plan: Plan, p: Point): Place {
  const { ring, rooms } = areas(plan);
  if (holds(ring, p)) return "rotunda";
  return rooms.find((r) => holds(r.floor, p) || holds(r.passage, p))?.id ?? 0;
}

function straightLineIsClear(all: Area[], blocks: Block[], a: Point, b: Point): boolean {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 0.05));
  for (let i = 0; i <= steps; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps };
    if (!all.some((area) => holds(area, p, 1e-5)) || isBlocked(blocks, p)) return false;
  }
  return true;
}

const point = ({ x, z }: Point): Point => ({ x, z });

/** Centre-line points strictly between two distances along the corridor, in walking order. */
function centreLine(from: number, to: number): Point[] {
  const points: Point[] = [];
  const low = Math.min(from, to), high = Math.max(from, to);
  for (let k = Math.floor(low / CENTRE_LINE_STEP) + 1; k * CENTRE_LINE_STEP < high; k++)
    points.push(point(alongCorridor(k * CENTRE_LINE_STEP)));
  return from <= to ? points : points.reverse();
}

/** Points to walk through, ending at the closest place to `to` where a visitor can stand. */
export function route(plan: Plan, from: Point, to: Point): Point[] {
  const start = nearestStand(plan, from);
  const goal = nearestStand(plan, to);
  const all = allAreas(plan);
  const blocks = blocksIn(plan);
  const isClear = (a: Point, b: Point) => straightLineIsClear(all, blocks, a, b);
  if (isClear(start, goal)) return [goal];

  const { rooms } = areas(plan);
  const bearing = (p: Point) => {
    const { ahead, right } = relativeTo(plan.rotunda, p);
    return Math.atan2(right, ahead);
  };
  const onRing = (angle: number) => offsetFrom(plan.rotunda, Math.cos(angle) * RING, Math.sin(angle) * RING);

  // How to get from a point to the ring around the plinth, and where it is joined.
  const toRing = (p: Point): { place: Place; path: Point[]; angle: number } => {
    const place = placeAt(plan, p);
    if (place === "rotunda") return { place, path: [], angle: bearing(p) };
    if (place === 0) {
      const s = Math.min(corridorPosition(p).s, plan.length);
      return { place, path: [...centreLine(s, plan.length), point(plan.end)], angle: Math.PI };
    }
    const room = plan.rooms.find((r) => r.id === place)!;
    return { place, path: [offsetFrom(room.centre, -HALF_ROOM + FROM_WALL), point(room.door)], angle: bearing(room.door) };
  };

  const out = toRing(start);
  const back = toRing(goal);
  let path: Point[];
  if (out.place === 0 && back.place === 0) {
    path = centreLine(corridorPosition(start).s, corridorPosition(goal).s);
  } else if (out.place === back.place && out.place !== "rotunda") {
    const passage = rooms.find((r) => r.id === out.place)!.passage;
    path = holds(passage, start) || holds(passage, goal) ? [out.path[0]] : [];
  } else {
    const turn = Math.atan2(Math.sin(back.angle - out.angle), Math.cos(back.angle - out.angle));
    const steps = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 4)));
    const ring = Array.from({ length: steps + 1 }, (_, i) => onRing(out.angle + (turn * i) / steps));
    path = [...out.path, ...ring, ...back.path.reverse()];
  }

  // Set off, and arrive, without doubling back to a point already within reach.
  while (path.length > 1 && isClear(start, path[1])) path.shift();
  while (path.length > 1 && isClear(path[path.length - 2], goal)) path.pop();
  const stops = [start, ...path, goal];
  return stops.slice(1).flatMap((to, i) => (isClear(stops[i], to) ? [to] : [...wayRound(blocks, stops[i], to, isClear), to]));
}

const hang = (work: GalleryWork, size: Size, at: Point, facing: number): Hung =>
  ({ work, size, at, y: ART_HEIGHT, facing, stand: at });

function standBefore(plan: Plan, { size, at, facing }: Hung): Point {
  const back = Math.max(1.6, 1.3 * Math.max(size.width, size.height));
  return nearestStand(plan, offsetFrom({ ...at, heading: facing }, back));
}

/**
 * Where easels stand, from the middle of each room: metres ahead, metres right, and how far each turns from
 * facing the door. They keep between the furniture in the middle and the places to stand before the walls.
 */
const EASELS: Record<1 | 2 | 3, [ahead: number, right: number, turn: number][]> = {
  1: [[2.7, -2.6, -0.35], [2.6, 2.7, 0.3], [-1.9, 2.9, 0.2]],
  2: [[2.7, 2.6, 0.35], [2.5, -2.7, -0.3], [-1.9, -2.9, -0.2]],
  3: [[2.6, -2.7, -0.3], [-2, 2.9, 0.25], [2.8, 2.5, 0.4]],
};

function onEasel(work: GalleryWork, size: Size, { id, centre }: Room, which: number): Hung {
  const [ahead, right, turn] = EASELS[id][which];
  const at = offsetFrom(centre, ahead, right);
  const facing = centre.heading + Math.PI + turn;
  const legs = { ...at, heading: facing };
  const easel = { a: offsetFrom(legs, -0.2, -0.3), b: offsetFrom(legs, -0.2, 0.3), reach: 0.7 };
  return { ...hang(work, sizeOnEasel(size), at, facing), y: EASEL_ART_HEIGHT, easel };
}

/** Which way a visitor faces to look at each wall, relative to the room, and where that stretch of wall is centred. */
const WALLS: Record<Wall, { turn: number; centre: number }> = {
  back: { turn: 0, centre: 0 },
  right: { turn: Math.PI / 2, centre: 0 },
  frontRight: { turn: Math.PI, centre: -FRONT_WALL_CENTRE },
  frontLeft: { turn: Math.PI, centre: FRONT_WALL_CENTRE },
  left: { turn: -Math.PI / 2, centre: 0 },
};

function furnish(plan: Plan, corridorWorks: number): Furniture[] {
  const around = (pose: Pose, half: number, reach: number): Block =>
    ({ a: offsetFrom(pose, 0, -half), b: offsetFrom(pose, 0, half), reach });
  const put = (kind: Furniture["kind"], pose: Pose, half: number, reach: number): Furniture =>
    ({ ...pose, kind, block: around(pose, half, reach) });

  // The wall opposite each corridor work is always free. Benches stand there, inside the margin visitors keep from walls.
  const benches = corridorSpots(corridorWorks)
    .filter((_, i) => i % 3 === 1 || corridorWorks === 1)
    .map(({ s, side }): Furniture => {
      const wall = alongCorridor(s, -side * (HALF_CORRIDOR - 0.3));
      return { x: wall.x, z: wall.z, heading: wall.heading + (side * Math.PI) / 2, kind: "bench" };
    });

  const { rotunda, rooms } = plan;
  const planters = [-1, 1].map((side) => {
    const heading = rotunda.heading + (side * Math.PI) / 4;
    return put("plant-tall", { ...offsetFrom({ ...rotunda, heading }, 6.1), heading }, 0, 0.7);
  });

  const inRooms = rooms.filter((room) => room.open).flatMap(({ id, centre }): Furniture[] => {
    if (id === 1)
      return [-1, 1].map((side) => {
        const { heading } = centre;
        const chair = { ...offsetFrom(centre, 0, side * 0.75), heading: heading - side * 0.25 };
        return { ...chair, kind: "armchair", block: around(centre, 0.8, 0.8) };
      });
    const bench = put("bench", centre, 0.55, 0.65);
    if (id === 3) return [bench];
    return [bench, put("plant-low", { ...offsetFrom(centre, 5.35, 5.35), heading: centre.heading }, 0, 0.75)];
  });
  return [{ ...rotunda, kind: "horse" }, ...planters, ...benches, ...inRooms];
}

/** `aspects` holds the width over height of images that have loaded, by work id. */
export function buildPlan(works: GalleryWork[], aspects: Record<string, number>): Plan {
  const inRoom = (id: number) => inOrder(works.filter((w) => w.room === id));
  const sized = (work: GalleryWork) => sizeOnWall(work, aspects[work.id] ?? null);

  const corridor = inRoom(0);
  const sections = sectionsFor(corridor.length);
  const length = sections * SECTION_LENGTH;
  const end = alongCorridor(length);
  const rotunda: Pose = { ...offsetFrom(end, ROTUNDA_MOUTH), heading: end.heading };
  const rooms = ([[1, Math.PI / 2], [2, -Math.PI / 2], [3, 0]] as const).map(([id, turn]): Room => {
    const direction: Pose = { ...rotunda, heading: rotunda.heading + turn };
    return {
      id,
      open: isRoomOpen(inRoom(id).length),
      centre: { ...offsetFrom(direction, ROOM_DISTANCE), heading: direction.heading },
      door: offsetFrom(direction, ROTUNDA_RADIUS),
    };
  });
  const plan: Plan = { sections, length, end, rotunda, rooms, hung: [], furniture: [], doorways: [] };
  plan.furniture = furnish(plan, corridor.length);
  plan.doorways = [
    { id: "entrance", x: 0, z: 0, heading: Math.PI, width: ENTRANCE_WIDTH, height: ENTRANCE_HEIGHT },
    { id: "corridor", ...point(end), heading: end.heading + Math.PI, width: CORRIDOR_WIDTH, height: VAULT_HEIGHT },
    ...rooms.filter((room) => room.open).map((room): Doorway =>
      ({ id: room.id, ...room.door, heading: room.centre.heading, width: DOOR_WIDTH, height: DOOR_HEIGHT })),
  ];

  corridorSpots(corridor.length).forEach(({ s, side }, i) => {
    const wall = alongCorridor(s, side * HALF_CORRIDOR);
    plan.hung.push(hang(corridor[i], sized(corridor[i]), point(wall), wall.heading - (side * Math.PI) / 2));
  });
  for (const room of rooms) {
    const all = inRoom(room.id);
    const list = all.slice(0, all.length - onEasels(all.length));
    const sizes = list.map(sized);
    roomSpots(sizes).forEach(({ wall, x, scale }, i) => {
      const { turn, centre } = WALLS[wall];
      const towards: Pose = { ...room.centre, heading: room.centre.heading + turn };
      const size = { width: sizes[i].width * scale, height: sizes[i].height * scale };
      plan.hung.push(hang(list[i], size, offsetFrom(towards, HALF_ROOM, centre + x), towards.heading + Math.PI));
    });
    plan.hung.push(...all.slice(list.length).map((work, i) => onEasel(work, sized(work), room, i)));
  }
  for (const piece of plan.hung) piece.stand = standBefore(plan, piece);
  return plan;
}
