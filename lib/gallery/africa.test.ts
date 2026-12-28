import { expect, test } from "vitest";
import { AFRICA, drawnShare, LESOTHO_ON_MAP } from "./africa";

test("the map is only finished once everything is ready", () => {
  expect(drawnShare(60, 1, false)).toBeLessThan(0.95);
  expect(drawnShare(60, 1, true)).toBe(1);
});

test("the drawing is seen even when everything is ready at once", () => {
  expect(drawnShare(0, 1, true)).toBe(0);
  expect(drawnShare(0.9, 1, true)).toBeCloseTo(0.5);
});

test("the pen moves while nothing has arrived yet", () => {
  expect(drawnShare(3, 0, false)).toBeGreaterThan(drawnShare(1, 0, false));
});

test("Lesotho sits inside the southern end of the continent", () => {
  const xs = LESOTHO_ON_MAP.filter((_, i) => i % 2 === 0), ys = LESOTHO_ON_MAP.filter((_, i) => i % 2);
  expect(Math.min(...ys)).toBeGreaterThan(900);
  expect(Math.max(...ys)).toBeLessThan(950);
  expect(Math.min(...xs)).toBeGreaterThan(600);
  expect(Math.max(...xs)).toBeLessThan(660);
  expect(AFRICA.outlines).toHaveLength(2);
});
