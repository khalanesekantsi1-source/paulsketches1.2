import { describe, expect, test } from "vitest";
import { neighbour, shouldWalk, travelSeconds, turn, viewDistance } from "./motion";
import type { Hung, Point } from "./plan";

test.each([[1, 0.9], [8, 2], [16, 4], [60, 4]])("%i m takes %f s", (m, s) => expect(travelSeconds(m)).toBeCloseTo(s));

describe("framing a piece", () => {
  const size = { width: 2, height: 1 };

  test("a piece fits wide and tall screens", () => {
    expect(viewDistance(size, 60, 0.46, 1, 0.55)).toBeGreaterThan(viewDistance(size, 60, 1.8, 0.7, 1));
  });

  test.each([[60, 0.46, 1, 0.55], [60, 1.8, 0.7, 1], [75, 0.5, 1, 1]])(
    "it fills the free space with 15%% to spare (%f, %f)",
    (fov, aspect, freeWidth, freeHeight) => {
      const seen = 2 * viewDistance(size, fov, aspect, freeWidth, freeHeight) * Math.tan((fov * Math.PI) / 360);
      const across = (size.width * 1.15) / (seen * aspect * freeWidth);
      const up = (size.height * 1.15) / (seen * freeHeight);
      expect(Math.max(across, up)).toBeCloseTo(1);
    },
  );
});

test("turning takes the short way", () => {
  expect(turn(3, -3)).toBeCloseTo(2 * Math.PI - 6);
  expect(turn(-3, 3)).toBeCloseTo(6 - 2 * Math.PI);
  expect(turn(0, 1)).toBeCloseTo(1);
  expect(turn(0, 20)).toBeCloseTo(20 - 6 * Math.PI);
});

describe("next and previous", () => {
  const stand = (slug: string, x: number) => ({ work: { slug }, stand: { x, z: 0 } }) as Hung;
  const hung = [stand("a", 0), stand("b", 10), stand("c", 20)];
  const origin: Point = { x: 0, z: 0 };

  test("they go round", () => {
    expect(neighbour(hung, "c", origin, 1)?.work.slug).toBe("a");
    expect(neighbour(hung, "a", origin, -1)?.work.slug).toBe("c");
  });

  test("next from nowhere is the nearest piece", () =>
    expect(neighbour(hung, null, { x: 11.5, z: 0 }, 1)?.work.slug).toBe("b"));

  test("next after closing a piece moves on from it", () => {
    // Large pieces are seen from well beyond their usual spot.
    const from = { x: 10, z: 1.4 };
    const closed = { slug: "b", at: from };
    expect(neighbour(hung, null, from, 1, closed)?.work.slug).toBe("c");
    expect(neighbour(hung, null, from, -1, closed)?.work.slug).toBe("a");
  });

  test("after walking away from a closed piece, next is the nearest again", () =>
    expect(neighbour(hung, null, { x: 19, z: 0 }, 1, { slug: "b", at: { x: 10, z: 0 } })?.work.slug).toBe("c"));

  test("a piece stood at but never opened is not skipped", () =>
    expect(neighbour(hung, null, { x: 10.2, z: 0 }, 1)?.work.slug).toBe("b"));

  test("a piece that is no longer hung counts as nowhere", () =>
    expect(neighbour(hung, "gone", { x: 11.5, z: 0 }, 1)?.work.slug).toBe("b"));

  test("an empty gallery has no next", () => expect(neighbour([], null, origin, 1)).toBeNull());
});

describe("walking keys", () => {
  const key = (name: string, extra: object = {}) =>
    ({ key: name, ctrlKey: false, metaKey: false, altKey: false, target: null, ...extra }) as unknown as KeyboardEvent;

  test("letters and arrows walk", () => {
    ["w", "A", "s", "d", "ArrowUp", "ArrowLeft"].forEach((name) => expect(shouldWalk(key(name))).toBe(true));
    ["Enter", "x", "Tab"].forEach((name) => expect(shouldWalk(key(name))).toBe(false));
  });

  test("a key a menu has already used doesn't walk", () =>
    expect(shouldWalk(key("ArrowUp", { defaultPrevented: true }))).toBe(false));

  test("keys are ignored while typing or with shortcuts", () => {
    expect(shouldWalk(key("w", { target: { tagName: "INPUT" } }))).toBe(false);
    expect(shouldWalk(key("w", { target: { tagName: "TEXTAREA" } }))).toBe(false);
    expect(shouldWalk(key("w", { target: { tagName: "DIV", isContentEditable: true } }))).toBe(false);
    expect(shouldWalk(key("w", { ctrlKey: true }))).toBe(false);
    expect(shouldWalk(key("w", { metaKey: true }))).toBe(false);
  });

  test("an open menu or dialog keeps its arrow keys", () => {
    const inMenu = { tagName: "DIV", closest: () => ({}) };
    expect(shouldWalk(key("ArrowDown", { target: inMenu }))).toBe(false);
  });
});
