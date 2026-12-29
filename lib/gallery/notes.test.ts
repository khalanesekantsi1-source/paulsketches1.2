import { expect, test } from "vitest";
import { listenForNotes, noteFlight } from "./notes";
import type { Quad } from "./quad";

const door: Quad = [{ x: 64, y: 102 }, { x: 338, y: 102 }, { x: 322, y: 419 }, { x: 80, y: 419 }];
const flights = Array.from({ length: 40 }, (_, n) => noteFlight(door, 402, n));

test("notes start small and unseen inside the doorway, and grow as they come out", () => {
  for (const path of flights) {
    const first = path[0], last = path.at(-1)!;
    expect(first.x).toBeGreaterThan(130);
    expect(first.x).toBeLessThan(290);
    expect(first.y).toBeGreaterThan(200);
    expect(first.y).toBeLessThan(380);
    expect(first.opacity).toBe(0);
    expect(last.opacity).toBe(0);
    expect(last.scale).toBeGreaterThan(first.scale * 2);
  }
});

test("they come out past the frame, but not over the header or the edge of the screen", () => {
  for (const path of flights) {
    const { x, y } = path.at(-1)!;
    expect(x < 80 || x > 322 || y < 110).toBe(true);
    for (const step of path) {
      expect(step.y).toBeGreaterThanOrEqual(80);
      expect(step.x).toBeGreaterThanOrEqual(20);
      expect(step.x).toBeLessThanOrEqual(382);
    }
  }
});

test("a note leaves when one is played, never in a rush, and never after a long wait", () => {
  const hear = listenForNotes();
  expect(hear(0.1, 0)).toBe(true);
  expect(hear(0.1, 100)).toBe(false);
  expect(hear(0.3, 300)).toBe(false); // too soon after the last
  for (let at = 400; at <= 900; at += 100) expect(hear(0.1, at)).toBe(false);
  expect(hear(0.2, 1000)).toBe(true); // suddenly louder
  expect(hear(0.1, 2000)).toBe(false);
  expect(hear(0.1, 2900)).toBe(true); // quiet for long enough
});
