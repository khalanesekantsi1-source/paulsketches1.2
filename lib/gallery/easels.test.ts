import { describe, expect, test } from "vitest";
import { onEasels } from "./layout";
import { companyIn } from "./people";
import { buildPlan, canStand, offsetFrom, placeAt, route, type Hung, type Point } from "./plan";
import type { GalleryWork, RoomId } from "./types";

const room = (id: RoomId, n: number, widthCm = 60, heightCm = 80): GalleryWork[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${id}-${i}`, slug: `${id}-${i}`, title: "Work", artistName: "Artist", category: null, medium: null,
    widthCm, heightCm, status: "available", room: id, slot: i, imagePath: null, isCopy: false,
    description: null, price: null, currency: "LSL", artistId: "owner", profileId: null,
  }));
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const fill = (n: number, w?: number, h?: number) => [...room(0, 9), ...room(1, n, w, h), ...room(2, n, w, h), ...room(3, n, w, h)];
const easelsIn = (hung: Hung[], id: RoomId) => hung.filter((h) => h.easel && h.work.room === id);

test("walls come first, and a full room has three easels", () =>
  expect([0, 1, 2, 3, 4, 5, 6, 7, 9, 24].map(onEasels)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3, 3]));

test("every work is shown once, and only works in the rooms stand on easels", () => {
  const { hung } = buildPlan(fill(7), {});
  expect(hung).toHaveLength(30);
  expect(new Set(hung.map((h) => h.work.id)).size).toBe(30);
  expect(easelsIn(hung, 0)).toHaveLength(0);
  for (const id of [1, 2, 3] as const) expect(easelsIn(hung, id).map((h) => h.work.slot)).toEqual([4, 5, 6]);
});

test("without works there are no easels and nobody round them", () => {
  const plan = buildPlan(room(0, 9), {});
  expect(plan.hung.some((h) => h.easel)).toBe(false);
  expect(companyIn(plan).gathered).toEqual([]);
});

test("a work too big for an easel is made to fit, keeping its shape", () => {
  for (const { size } of easelsIn(buildPlan(fill(7, 200, 100), {}).hung, 1)) {
    expect(size.width).toBeLessThanOrEqual(1.1);
    expect(size.width / size.height).toBeCloseTo(2);
  }
});

describe.each([7, 12, 24])("with %i works in each room", (n) => {
  const plan = buildPlan(fill(n), {});
  const easels = plan.hung.filter((h) => h.easel);
  const { gathered } = companyIn(plan);

  test("easels keep clear of furniture, one another and the way in", () => {
    for (const { at, work } of easels) {
      const here = plan.rooms.find((r) => r.id === work.room)!;
      const others = [...plan.furniture, ...easels.map((h) => h.at).filter((other) => other !== at)];
      expect(Math.min(...others.map((other) => gap(other, at)))).toBeGreaterThan(1.8);
      expect(canStand(plan, at)).toBe(false);
      for (let ahead = -5.4; ahead < -1.8; ahead += 0.2) expect(gap(offsetFrom(here.centre, ahead), at)).toBeGreaterThan(1.6);
    }
  });

  test("each is viewed from straight in front", () => {
    for (const { at, facing, stand } of easels) {
      expect(canStand(plan, stand)).toBe(true);
      expect(gap(stand, offsetFrom({ ...at, heading: facing }, gap(stand, at)))).toBeLessThan(0.05);
    }
  });

  test("none comes between a visitor and a piece on the wall", () => {
    for (const piece of plan.hung.filter((h) => !h.easel && h.work.room)) {
      expect(gap(piece.stand, offsetFrom({ ...piece.at, heading: piece.facing }, gap(piece.stand, piece.at)))).toBeLessThan(0.05);
      for (let t = 0; t <= 1; t += 0.05) {
        const p = { x: piece.stand.x + (piece.at.x - piece.stand.x) * t, z: piece.stand.z + (piece.at.z - piece.stand.z) * t };
        for (const { at } of easels) expect(gap(at, p)).toBeGreaterThan(0.6);
      }
    }
  });

  test("every piece can still be walked to", () => {
    for (const { stand } of plan.hung) {
      const path = [{ x: 0, z: -1 }, ...route(plan, { x: 0, z: -1 }, stand)];
      expect(gap(path.at(-1)!, stand)).toBeLessThan(0.01);
      path.slice(1).forEach((b, i) => {
        for (let t = 0; t <= 1; t += 0.05)
          expect(canStand(plan, { x: path[i].x + (b.x - path[i].x) * t, z: path[i].z + (b.z - path[i].z) * t })).toBe(true);
      });
    }
  });

  test("walks across a room go round the easels", () => {
    const { centre } = plan.rooms[n % 3];
    const spots = [-5, -2.5, 0, 2.5, 5].flatMap((a) => [-5, -2.5, 0, 2.5, 5].map((b) => offsetFrom(centre, a, b))).filter((p) => canStand(plan, p));
    const cut = spots.flatMap((from) => spots.map((to) => [from, ...route(plan, from, to)])).filter((path) =>
      path.slice(1).some((b, i) => Array.from({ length: 41 }, (_, k) => k / 40).some((t) =>
        !canStand(plan, { x: path[i].x + (b.x - path[i].x) * t, z: path[i].z + (b.z - path[i].z) * t }))));
    expect(cut).toEqual([]);
  });

  test("one or two people look at each, never the same person twice in a room", () => {
    expect(gathered.map((g) => g.slug).sort()).toEqual(easels.map((h) => h.work.slug).sort());
    for (const { slug, people } of gathered) {
      const { at, work } = easels.find((h) => h.work.slug === slug)!;
      expect([1, 2]).toContain(people.length);
      for (const { pose } of people) {
        expect(canStand(plan, pose)).toBe(true);
        expect(placeAt(plan, pose)).toBe(work.room);
        expect(gap(pose, at)).toBeGreaterThan(1.1);
        expect(gap(pose, at)).toBeLessThan(2.2);
        expect(Math.cos(pose.heading - Math.atan2(at.x - pose.x, pose.z - at.z))).toBeGreaterThan(0.95);
      }
      if (people.length === 2) expect(gap(people[0].pose, people[1].pose)).toBeGreaterThan(0.6);
    }
    for (const id of [1, 2, 3]) {
      const here = gathered.filter((g) => easels.find((h) => h.work.slug === g.slug)!.work.room === id).flatMap((g) => g.people);
      expect(here).toHaveLength(4);
      expect(new Set(here.map((p) => p.who)).size).toBe(4);
    }
  });
});
