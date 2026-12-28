import { describe, expect, test } from "vitest";
import { companyIn, Stroller } from "./people";
import { buildPlan, canStand, corridorDistance, type Point } from "./plan";
import type { GalleryWork, RoomId } from "./types";

const works = (n: number, room: RoomId = 0): GalleryWork[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${room}-${i}`, slug: `${room}-${i}`, title: "Work", artistName: "Artist", category: null, medium: null,
    widthCm: 60, heightCm: 80, status: "available", room, slot: i, imagePath: null, isCopy: false,
    description: null, price: null, currency: "LSL", artistId: "owner", profileId: null,
  }));
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

describe.each([1, 3, 9, 13])("with %i works in the corridor", (n) => {
  const plan = buildPlan(works(n), {});
  const company = companyIn(plan);

  test("those sitting are on benches", () => {
    const benches = plan.furniture.filter((f) => f.kind === "bench");
    for (const seat of company.seated) expect(Math.min(...benches.map((b) => gap(b, seat)))).toBeLessThan(0.8);
  });

  test("the stroll never crosses walls, furniture or people standing still", () => {
    expect(company.stroll.length).toBeGreaterThan(10);
    company.stroll.forEach((p, i) => {
      const next = company.stroll[(i + 1) % company.stroll.length];
      expect(canStand(plan, p)).toBe(true);
      expect(gap(p, next)).toBeLessThan(2.6);
      for (const other of [...company.seated, ...(company.viewing?.poses ?? [])]) expect(gap(p, other)).toBeGreaterThan(0.75);
    });
  });
});

test("a pair stands together before one piece, facing it", () => {
  const plan = buildPlan(works(9), {});
  const { viewing } = companyIn(plan);
  const piece = plan.hung.find((h) => h.work.slug === viewing!.slug)!;
  const [a, b] = viewing!.poses;
  expect(gap(a, b)).toBeGreaterThan(0.6);
  expect(gap(a, b)).toBeLessThan(1.2);
  for (const pose of [a, b]) {
    const bearing = Math.atan2(piece.at.x - pose.x, -(piece.at.z - pose.z));
    expect(Math.cos(pose.heading - bearing)).toBeGreaterThan(0.95);
  }
});

test("an empty corridor has no one looking at art", () => {
  expect(companyIn(buildPlan([], {})).viewing).toBeNull();
});

describe("a stroller", () => {
  const plan = buildPlan(works(9), {});
  const company = companyIn(plan);
  const run = (stroller: Stroller, seconds: number, each: (s: Stroller) => void) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      stroller.update(1 / 30);
      each(stroller);
    }
  };

  test("never jumps, and never leaves the walkable floor", () => {
    const stroller = new Stroller(company, 0);
    let last = { ...stroller.pose };
    run(stroller, 300, ({ pose }) => {
      expect(gap(last, pose)).toBeLessThan(0.05);
      expect(canStand(plan, pose)).toBe(true);
      last = { ...pose };
    });
  });

  test("stops now and then to look at a piece, then carries on", () => {
    const stroller = new Stroller(company, 0);
    let stopped = 0, walked = 0, spells = 0, was = 1;
    run(stroller, 240, ({ pace }) => {
      if (pace === 0) stopped++;
      if (pace === 1) walked++;
      if (pace === 0 && was > 0) spells++;
      was = pace;
    });
    expect(spells).toBeGreaterThan(1);
    expect(walked).toBeGreaterThan(stopped);
  });

  test("two of them keep well apart", () => {
    const one = new Stroller(company, 0), two = new Stroller(company, 1);
    let nearest = Infinity;
    for (let t = 0; t < 900; t += 1 / 15) {
      one.update(1 / 15);
      two.update(1 / 15);
      nearest = Math.min(nearest, gap(one.pose, two.pose));
    }
    expect(nearest).toBeGreaterThan(0.7);
  });

  test("turns back before the entrance", () => {
    expect(Math.min(...company.stroll.map(corridorDistance))).toBeGreaterThan(2);
  });
});
