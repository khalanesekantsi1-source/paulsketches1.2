import { describe, expect, test } from "vitest";
import { alongCorridor, buildPlan, canStand, nearestStand, placeAt, route, type Plan, type Point } from "./plan";
import type { GalleryWork, RoomId } from "./types";

const closeTo = (value: number) => expect.closeTo(value, 3);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const step = (p: Point, heading: number, metres: number): Point => ({
  x: p.x + Math.sin(heading) * metres,
  z: p.z - Math.cos(heading) * metres,
});

function room(id: RoomId, n: number): GalleryWork[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${id}-${i}`, slug: `${id}-${i}`, title: "Work", artistName: "Artist", category: null, medium: null,
    widthCm: 60, heightCm: 80, status: "available", room: id, slot: i, imagePath: null, isCopy: false,
    description: null, price: null, currency: "LSL", artistId: "owner", profileId: null,
  }));
}
const corridor = (n: number) => room(0, n);
const everyRoom = (n: number) => [...corridor(n), ...room(1, 1), ...room(2, 1), ...room(3, 1)];

function samplesEvery(metres: number, path: Point[]): Point[] {
  return path.slice(1).flatMap((b, i) => {
    const a = path[i];
    const steps = Math.max(1, Math.ceil(distance(a, b) / metres));
    return Array.from({ length: steps + 1 }, (_, k) => ({
      x: a.x + ((b.x - a.x) * k) / steps,
      z: a.z + ((b.z - a.z) * k) / steps,
    }));
  });
}

function expectClear(plan: Plan, path: Point[]) {
  const blocked = samplesEvery(0.1, path).filter((p) => !canStand(plan, p));
  expect(blocked).toEqual([]);
}

describe("where things are", () => {
  test("the corridor end for 3, 5 and 7 sections", () => {
    expect(alongCorridor(21)).toMatchObject({ x: closeTo(4.857), z: closeTo(-20.231) });
    expect(alongCorridor(35)).toMatchObject({ x: closeTo(13.052), z: closeTo(-31.511) });
    expect(alongCorridor(49)).toMatchObject({ x: closeTo(24.332), z: closeTo(-39.706) });
  });

  test("offsets go to the visitor's right", () =>
    expect(alongCorridor(0, 2)).toMatchObject({ x: closeTo(2), z: closeTo(0) }));

  test("the rotunda follows the corridor", () =>
    expect(buildPlan(corridor(9), {}).rotunda).toMatchObject({ x: closeTo(17.339), z: closeTo(-35.798) }));

  test("Room I is on the right, II on the left, III straight ahead", () => {
    const { rotunda, rooms } = buildPlan(corridor(9), {});
    const bearings = rooms.map((r) => r.centre.heading - rotunda.heading);
    expect(rooms.map((r) => r.id)).toEqual([1, 2, 3]);
    expect(bearings).toEqual([closeTo(Math.PI / 2), closeTo(-Math.PI / 2), closeTo(0)]);
    rooms.forEach((r) => expect(r.centre).toMatchObject(
      Object.fromEntries(Object.entries(step(rotunda, r.centre.heading, 14.5)).map(([k, v]) => [k, closeTo(v)]))));
  });

  test.each([0, 1, 6, 13, 14])("nothing overlaps with %i corridor works", (n) => {
    const plan = buildPlan(everyRoom(n), {});
    const line = Array.from({ length: 100 }, (_, i) => alongCorridor((plan.length * i) / 99));
    const insideRoom = (p: Point, centre: Plan["rooms"][number]["centre"]) => {
      const dx = p.x - centre.x, dz = p.z - centre.z;
      const ahead = dx * Math.sin(centre.heading) - dz * Math.cos(centre.heading);
      const right = dx * Math.cos(centre.heading) + dz * Math.sin(centre.heading);
      return Math.abs(ahead) < 6 && Math.abs(right) < 6;
    };
    for (const room of plan.rooms) {
      const { heading } = room.centre;
      const corners = [[6, 6], [6, -6], [-6, 6], [-6, -6]].map(([a, r]) =>
        step(step(room.centre, heading, a), heading + Math.PI / 2, r));
      for (const corner of corners) {
        line.forEach((p) => expect(distance(p, corner)).toBeGreaterThan(3.5));
        plan.rooms.filter((r) => r !== room).forEach((r) => expect(insideRoom(corner, r.centre)).toBe(false));
      }
      line.forEach((p) => expect(insideRoom(p, room.centre)).toBe(false));
    }
  });
});

describe("where visitors can stand", () => {
  test("closed rooms keep visitors and works out", () => {
    const plan = buildPlan(corridor(9), {});
    for (const room of plan.rooms) {
      expect(room.open).toBe(false);
      expect(canStand(plan, room.centre)).toBe(false);
      expect(distance(nearestStand(plan, room.centre), room.door)).toBeLessThan(1);
    }
  });

  test("an open room can be entered", () => {
    const plan = buildPlan(everyRoom(9), {});
    plan.rooms.forEach((room) => {
      expect(room.open).toBe(true);
      expect(canStand(plan, step(room.centre, room.centre.heading, 3))).toBe(true);
      expect(canStand(plan, room.door)).toBe(true);
    });
  });

  test("walls and the plinth stop visitors", () => {
    const plan = buildPlan(corridor(9), {});
    expect(canStand(plan, alongCorridor(10, 2.8))).toBe(true);
    expect(canStand(plan, alongCorridor(10, 3))).toBe(false);
    expect(canStand(plan, alongCorridor(0.5))).toBe(false);
    expect(canStand(plan, plan.rotunda)).toBe(false);
  });

  test("points beyond a wall come back inside", () => {
    const plan = buildPlan(corridor(9), {});
    for (const p of [alongCorridor(10, 9), alongCorridor(20, -30), { x: 0, z: 50 }, plan.rotunda, { x: 400, z: 3 }])
      expect(canStand(plan, nearestStand(plan, p))).toBe(true);
  });

  test("a point visitors can stand on is left alone", () => {
    const plan = buildPlan(corridor(9), {});
    const p = alongCorridor(10, 1);
    expect(nearestStand(plan, p)).toEqual({ x: p.x, z: p.z });
  });

  test("each space knows its name", () => {
    const plan = buildPlan(everyRoom(9), {});
    expect(placeAt(plan, alongCorridor(10))).toBe(0);
    expect(placeAt(plan, step(plan.rotunda, 0, 3))).toBe("rotunda");
    expect(plan.rooms.map((r) => placeAt(plan, r.centre))).toEqual([1, 2, 3]);
  });
});

describe("walking", () => {
  test("every work can be reached without crossing a wall", () => {
    const plan = buildPlan([...corridor(13), ...room(1, 4), ...room(2, 9), ...room(3, 24)], {});
    expect(plan.hung).toHaveLength(50);
    let from: Point = alongCorridor(0.6);
    for (const h of plan.hung) {
      expect(canStand(plan, h.stand)).toBe(true);
      const path = [from, ...route(plan, from, h.stand)];
      expect(path.at(-1)).toEqual(h.stand);
      expectClear(plan, path);
      from = h.stand;
    }
  });

  test("any two places connect, both ways", () => {
    const plan = buildPlan(everyRoom(13), {});
    const spots = [0.6, 12, 30, 49].flatMap((s) => [-2.9, 0, 2.9].map((o) => alongCorridor(s, o)))
      .concat([0, 1, 2, 3, 4, 5, 6].map((a) => ({ ...step(plan.rotunda, a, 6), heading: 0 })))
      .concat(plan.rooms.flatMap((r) => [r.centre, { ...r.door, heading: 0 }, { ...step(r.centre, 1, 5), heading: 0 }]))
      .map((p) => nearestStand(plan, p));
    for (const a of spots) for (const b of spots) expectClear(plan, [a, ...route(plan, a, b)]);
  }, 30_000);

  test("walking into a closed room ends at its door", () => {
    const plan = buildPlan(corridor(9), {});
    const path = route(plan, alongCorridor(5), plan.rooms[2].centre);
    expect(distance(path.at(-1)!, plan.rooms[2].door)).toBeLessThan(1);
  });
});

describe("furniture", () => {
  const everything = () => buildPlan([...corridor(13), ...room(1, 4), ...room(2, 9), ...room(3, 24)], {});
  const inRoom = (plan: Plan, id: number) =>
    plan.furniture.filter((f) => distance(f, plan.rooms[id - 1].centre) < 6);

  test("nobody can stand in it", () => {
    const plan = everything();
    expect(plan.furniture.length).toBeGreaterThan(5);
    plan.furniture.forEach((f) => expect(canStand(plan, f)).toBe(false));
  });

  test("closed rooms have none", () => {
    const plan = buildPlan(corridor(9), {});
    plan.rooms.forEach((r) => expect(inRoom(plan, r.id)).toEqual([]));
    expect(plan.furniture.some((f) => f.kind === "bench")).toBe(true);
  });

  test("tapping it leads to a place beside it", () => {
    const plan = everything();
    for (const f of plan.furniture) {
      const beside = nearestStand(plan, f);
      expect(canStand(plan, beside)).toBe(true);
      expect(distance(beside, f)).toBeLessThan(1.7);
    }
  });

  test("visitors walk round it to the far side", () => {
    const plan = everything();
    for (const { centre } of plan.rooms)
      for (const turn of [0, 0.4, Math.PI / 2, 2]) {
        const from = step(centre, centre.heading + turn, 2), to = step(centre, centre.heading + turn + Math.PI, 2);
        const path = [from, ...route(plan, from, to)];
        expect(path.at(-1)).toEqual({ x: to.x, z: to.z });
        expectClear(plan, path);
        const walked = path.slice(1).reduce((sum, p, i) => sum + distance(p, path[i]), 0);
        expect(walked).toBeLessThan(7);
      }
  });

  test("corridor benches face an artwork and block neither walls' works", () => {
    for (const n of [1, 2, 6, 13, 14]) {
      const plan = buildPlan(corridor(n), {});
      const benches = plan.furniture.filter((f) => f.kind === "bench");
      expect(benches.length).toBeGreaterThan(0);
      for (const bench of benches) {
        const seen = plan.hung.filter((h) => distance(h.at, step(bench, bench.heading, 6.7)) < 0.1);
        expect(seen).toHaveLength(1);
        plan.hung.forEach((h) => expect(distance(h.at, bench)).toBeGreaterThan(1.6));
      }
    }
  });
});

describe("hanging", () => {
  test("artworks face into the space", () => {
    const plan = buildPlan([...corridor(9), ...room(1, 24)], {});
    plan.hung.forEach((h) => expect(canStand(plan, step(h.at, h.facing, 1.2))).toBe(true));
  });

  test("visiting order is corridor, then rooms I, II, III", () => {
    const plan = buildPlan([...room(3, 1), ...room(1, 1), ...corridor(2), ...room(2, 1)], {});
    expect(plan.hung.map((h) => h.work.id)).toEqual(["0-0", "0-1", "1-0", "2-0", "3-0"]);
  });

  test("a loaded image sets the shape", () => {
    const [h] = buildPlan(corridor(1), { "0-0": 2 }).hung;
    expect(h.size.width / h.size.height).toBeCloseTo(2);
    expect(h.y).toBe(1.6);
  });
});
