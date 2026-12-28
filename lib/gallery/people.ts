import { turn } from "./motion";
import { alongCorridor, CORRIDOR_WIDTH, corridorDistance, offsetFrom, ROTUNDA_MOUTH, type Hung, type Plan, type Point, type Pose } from "./plan";

/** How far either side of the corridor's middle people stroll. */
const LANE = 0.5;
const TURN_BACK = 3.2;
const STEP = 1.75;
const RING = 3.4;
const LOOK_FROM = 2.1;
const APART = 0.42;
const EASEL_FROM = 1.6;
/** How many people stand at each easel in a room. */
const AT_EASELS: Record<number, number[]> = { 1: [2, 1, 1], 2: [1, 2, 1], 3: [1, 1, 2] };

const STROLL_SPEED = 0.8;
const LOOK_SECONDS = 9;
/** Seconds to come to a stop, or set off. */
const EASE_SECONDS = 0.7;
const TURN_SECONDS = 0.45;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export type Company = {
  /** Sitting, facing away from the wall. */
  seated: Pose[];
  /** Two people talking about a piece. */
  viewing: { slug: string; poses: [Pose, Pose] } | null;
  /** At the easels, one or two to each. `who` tells apart the people in one room. */
  gathered: { slug: string; people: { who: number; pose: Pose }[] }[];
  /** A closed walk down the corridor, round the rotunda and back. */
  stroll: Point[];
  /** Pieces to stop at along the way, for each of two strollers. */
  stops: [Stop[], Stop[]];
};
type Stop = { metres: number; look: Point };

/** Standing before a piece, `aside` metres to one side of it and turned towards it. */
const before = ({ at, facing }: Hung, back: number, aside: number): Pose =>
  ({ ...offsetFrom({ ...at, heading: facing }, back, aside), heading: facing + Math.PI + Math.atan(aside / back) * 0.65 });

function gather(plan: Plan): Company["gathered"] {
  return plan.rooms.flatMap(({ id }) => {
    let who = 0;
    return plan.hung.filter((h) => h.easel && h.work.room === id).map((piece, i) => {
      const pair = AT_EASELS[id][i] === 2;
      const asides = pair ? [-APART, APART] : [i % 2 ? 0.28 : -0.28];
      return { slug: piece.work.slug, people: asides.map((aside) => ({ who: who++, pose: before(piece, EASEL_FROM + (pair ? aside * 0.25 : 0), aside) })) };
    });
  });
}

/** Who is in the gallery, and where. */
export function companyIn(plan: Plan): Company {
  const corridor = plan.hung.filter((h) => h.work.room === 0);
  const benches = plan.furniture.filter((f) => f.kind === "bench" && !f.block);
  const seated = benches.slice(0, 2).map((bench, i): Pose => ({ ...offsetFrom(bench, 0, i ? -0.35 : 0.35), heading: bench.heading }));

  const seen = corridor.length > 1 ? corridor[Math.floor(corridor.length / 2)] : undefined;
  const viewing = seen ? {
    slug: seen.work.slug,
    poses: [before(seen, LOOK_FROM, -APART), before(seen, LOOK_FROM, APART)] as [Pose, Pose],
  } : null;

  const steps = Math.ceil((plan.length - TURN_BACK) / STEP);
  const lane = (offset: number) => Array.from({ length: steps + 1 }, (_, i) => {
    const { x, z } = alongCorridor(TURN_BACK + ((plan.length - TURN_BACK) * i) / steps, offset);
    return { x, z };
  });
  const joins = -Math.sqrt(RING ** 2 - LANE ** 2);
  const inside = [(-ROTUNDA_MOUTH + joins) / 2];
  const from = Math.atan2(LANE, joins);
  const turns = 12;
  const ring = Array.from({ length: turns + 1 }, (_, i) => {
    const angle = from - (2 * from * i) / turns;
    return offsetFrom(plan.rotunda, Math.cos(angle) * RING, Math.sin(angle) * RING);
  });
  const { x, z } = alongCorridor(TURN_BACK - LANE);
  const stroll = [
    ...lane(LANE),
    ...inside.map((ahead) => offsetFrom(plan.rotunda, ahead, LANE)),
    ...ring,
    ...inside.map((ahead) => offsetFrom(plan.rotunda, ahead, -LANE)),
    ...lane(-LANE).reverse(),
    { x, z },
  ];

  const path = measure(stroll);
  const all = corridor.filter((h) => h !== seen).map((h): Stop => {
    // Each piece is looked at from the lane nearer to it.
    const s = corridorDistance(h.at);
    const side = distance(h.at, alongCorridor(s, CORRIDOR_WIDTH / 2)) < 1 ? LANE : -LANE;
    return { metres: nearestAlong(path, alongCorridor(s, side)), look: h.at };
  }).sort((a, b) => a.metres - b.metres);
  // As many for one as the other, so neither catches up with the other.
  const each = Math.floor(all.length / 2);
  const stops: Company["stops"] = [all.filter((_, i) => i % 2 === 0).slice(0, each), all.filter((_, i) => i % 2 === 1).slice(0, each)];
  return { seated, viewing, gathered: gather(plan), stroll, stops };
}

type Path = { points: Point[]; starts: number[]; total: number };

/** The walk with its corners rounded, measured along its length. */
function measure(stroll: Point[]): Path {
  const n = stroll.length;
  const points: Point[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => stroll[(i + k + n) % n]);
    const pieces = Math.max(1, Math.ceil(distance(b, c) / 0.2));
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const mix = (p: number, q: number, r: number, s: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      points.push({ x: mix(a.x, b.x, c.x, d.x), z: mix(a.z, b.z, c.z, d.z) });
    }
  }
  let total = 0;
  const starts = points.map((p, i) => {
    const start = total;
    total += distance(p, points[(i + 1) % points.length]);
    return start;
  });
  return { points, starts, total };
}

function nearestAlong({ points, starts }: Path, p: Point) {
  const best = points.reduce((nearest, q, i) => (distance(q, p) < distance(points[nearest], p) ? i : nearest), 0);
  return starts[best];
}

/** Someone taking the stroll, stopping now and then to look at a piece. `which` starts half a lap apart. */
export class Stroller {
  pose: Pose;
  /** 0 standing, 1 walking. */
  pace = 1;
  static readonly speed = STROLL_SPEED;
  private readonly path: Path;
  private readonly stops: Stop[];
  private metres: number;
  private waiting = 0;
  private stop: Stop | null = null;

  constructor(company: Company, which: 0 | 1) {
    this.path = measure(company.stroll);
    this.stops = company.stops[which];
    this.metres = (this.path.total * (which ? 0.62 : 0.12)) % this.path.total;
    this.pose = this.at(this.metres);
  }

  update(dt: number) {
    if (this.waiting > 0) {
      this.pace = Math.max(0, this.pace - dt / EASE_SECONDS);
      if (this.pace === 0) this.waiting -= dt;
    } else {
      const ahead = Math.abs(turn(this.pose.heading, this.at(this.metres).heading));
      // Faces the way on before setting off.
      if (!this.stop || ahead < 0.25) {
        this.pace = Math.min(1, this.pace + dt / EASE_SECONDS);
        if (this.pace === 1) this.stop = null;
      }
    }

    const before = this.metres;
    this.metres = (this.metres + STROLL_SPEED * this.pace * dt) % this.path.total;
    const lead = (STROLL_SPEED * EASE_SECONDS) / 2;
    if (!this.waiting && !this.stop) {
      const reached = this.stops.find(({ metres }) => {
        const at = (metres - lead + this.path.total) % this.path.total;
        return before < at && this.metres >= at;
      });
      if (reached) {
        this.stop = reached;
        this.waiting = LOOK_SECONDS;
      }
    }
    if (this.waiting < 0) this.waiting = 0;

    const { x, z, heading } = this.at(this.metres);
    const looking = this.stop && this.waiting > 0 && this.pace < 0.5;
    const aim = looking ? Math.atan2(this.stop!.look.x - x, z - this.stop!.look.z) : heading;
    const follow = 1 - Math.exp(-dt / TURN_SECONDS);
    this.pose = { x, z, heading: this.pose.heading + turn(this.pose.heading, aim) * follow };
  }

  private at(metres: number): Pose {
    const { points, starts, total } = this.path;
    let low = 0, high = points.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= metres) low = middle;
      else high = middle - 1;
    }
    const a = points[low], b = points[(low + 1) % points.length];
    const leg = (low + 1 < points.length ? starts[low + 1] : total) - starts[low];
    const t = leg ? (metres - starts[low]) / leg : 0;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(b.x - a.x, a.z - b.z) };
  }
}
