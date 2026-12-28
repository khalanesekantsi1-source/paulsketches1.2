import { describe, expect, test } from "vitest";
import { corridorSpots, inOrder, isRoomOpen, roomSpots, sectionsFor, sizeOnWall } from "./layout";
import type { GalleryWork } from "./types";

const closeTo = (value: number) => expect.closeTo(value, 3);

function w(id: string, slot: number | null): GalleryWork {
  return {
    id, slug: id, title: id, artistName: "Artist", category: null, medium: null,
    widthCm: null, heightCm: null, status: "available", room: 0, slot, imagePath: null, isCopy: false,
  description: null, price: null, currency: "LSL", artistId: "owner", profileId: null,
  };
}

describe("corridor length", () => {
  test.each([[0, 3], [1, 3], [6, 3], [7, 4], [8, 4], [9, 5], [10, 5], [11, 6], [12, 6], [13, 7], [14, 7], [20, 7]])(
    "%i works need %i sections",
    (n, sections) => expect(sectionsFor(n)).toBe(sections),
  );
});

describe("size on the wall", () => {
  test("real size is multiplied by 1.8", () =>
    expect(sizeOnWall({ widthCm: 30, heightCm: 40 }, 0.75)).toEqual({ width: closeTo(0.54), height: closeTo(0.72) }));

  test("shape follows the image, not the entered size", () => {
    const s = sizeOnWall({ widthCm: 30, heightCm: 40 }, 4 / 3);
    expect(s.width / s.height).toBeCloseTo(4 / 3);
    expect(s.width).toBeCloseTo(0.72);
  });

  test("no entered size counts as 60 cm", () =>
    expect(sizeOnWall({ widthCm: null, heightCm: null }, 0.5).height).toBeCloseTo(1.08));

  test("large works are capped without changing shape", () => {
    const s = sizeOnWall({ widthCm: 400, heightCm: 200 }, 2);
    expect(s.width).toBeCloseTo(2.2);
    expect(s.height).toBeCloseTo(1.1);
  });

  test("tall works are capped at 2.4", () => {
    const s = sizeOnWall({ widthCm: 100, heightCm: 400 }, 0.25);
    expect(s.width).toBeCloseTo(0.6);
    expect(s.height).toBeCloseTo(2.4);
  });

  test.each([null, 0, NaN, Infinity])("a missing image (%s) still gets a usable size", (aspect) => {
    const s = sizeOnWall({ widthCm: null, heightCm: null }, aspect);
    expect(s.width).toBeCloseTo(0.81);
    expect(s.height).toBeCloseTo(1.08);
  });

  test("until the image loads, the entered size gives the shape", () => {
    const s = sizeOnWall({ widthCm: 40, heightCm: 20 }, null);
    expect(s.width).toBeCloseTo(0.72);
    expect(s.height).toBeCloseTo(0.36);
  });
});

describe("corridor spots", () => {
  test.each([1, 5, 6, 9, 13, 14])("corridor holds %i works, alternating and in bounds", (n) => {
    const spots = corridorSpots(n);
    const length = sectionsFor(n) * 7;
    expect(spots).toHaveLength(n);
    spots.forEach((p, i) => {
      expect(p.side).toBe(i % 2 ? 1 : -1);
      expect(p.s).toBeCloseTo((length * (i + 0.5)) / n);
    });
  });
});

describe("room spots", () => {
  test("one work hangs opposite the door", () =>
    expect(roomSpots([{ width: 1, height: 1 }])).toEqual([{ wall: "back", x: closeTo(0), scale: 1 }]));

  test.each([1, 4, 9, 16, 18, 24])("%i works fit a room without overlapping", (n) => {
    const sizes = Array.from({ length: n }, () => ({ width: 2.2, height: 1 }));
    const spots = roomSpots(sizes);
    expect(spots).toHaveLength(n);
    for (const wall of ["back", "right", "frontRight", "frontLeft", "left"] as const) {
      const usable = wall.startsWith("front") ? 4.4 : 11.2;
      const on = spots.map((s, i) => ({ ...s, w: sizes[i].width * s.scale })).filter((s) => s.wall === wall);
      expect(new Set(on.map((s) => s.scale)).size).toBeLessThanOrEqual(1);
      on.sort((a, b) => a.x - b.x).forEach((s, i) => {
        expect(Math.abs(s.x) + s.w / 2).toBeLessThanOrEqual(usable / 2 + 1e-6);
        if (i) expect(s.x - on[i - 1].x).toBeGreaterThanOrEqual((s.w + on[i - 1].w) / 2 + 0.3 - 1e-6);
      });
    }
  });

  test("order runs clockwise from the back wall", () => {
    const spots = roomSpots(Array.from({ length: 24 }, () => ({ width: 1, height: 1 })));
    expect([...new Set(spots.map((s) => s.wall))]).toEqual(["back", "right", "frontRight", "frontLeft", "left"]);
    expect(spots.slice(0, 6).map((s) => s.x)).toEqual(spots.slice(0, 6).map((s) => s.x).sort((a, b) => a - b));
  });
});

test("order is by slot, with unplaced works last and ties stable", () =>
  expect(inOrder([w("c", null), w("b", 4), w("a", 0), w("d", 4)]).map((x) => x.id)).toEqual(["a", "b", "d", "c"]));

test("rooms open only with work in them", () => {
  expect(isRoomOpen(0)).toBe(false);
  expect(isRoomOpen(1)).toBe(true);
});
