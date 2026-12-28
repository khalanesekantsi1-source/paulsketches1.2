import { expect, test } from "vitest";
import { AFRICA, drawnAt, FINISH_SECONDS, LESOTHO_ON_MAP, OUTLINE_SECONDS } from "./africa";

test("the outline is drawn at one steady pace", () => {
  const at = (seconds: number) => drawnAt(seconds, null).outline;
  expect(at(0)).toBe(0);
  expect(at(OUTLINE_SECONDS / 2)).toBeCloseTo(0.5);
  expect(at(OUTLINE_SECONDS)).toBe(1);
  expect(at(60)).toBe(1);
});

test("while the gallery is still on its way the pen goes on to shade, and never stops for long", () => {
  expect(drawnAt(OUTLINE_SECONDS, null).shading).toBe(0);
  for (let s = OUTLINE_SECONDS; s < 30; s++) expect(drawnAt(s + 1, null).shading).toBeGreaterThan(drawnAt(s, null).shading);
  expect(drawnAt(1000, null).shading).toBeLessThanOrEqual(1);
});

test("once the gallery is ready the drawing is finished without a jump", () => {
  const ready = 1;
  const before = drawnAt(ready, null).outline;
  expect(drawnAt(ready, ready).outline).toBeCloseTo(before);
  expect(drawnAt(ready + FINISH_SECONDS / 2, ready).outline).toBeGreaterThan(before);
  expect(drawnAt(ready + FINISH_SECONDS, ready).outline).toBeCloseTo(1);
});

test("shading stops where it is when the gallery is ready", () => {
  const ready = OUTLINE_SECONDS + 3;
  expect(drawnAt(ready + 5, ready).shading).toBeCloseTo(drawnAt(ready, null).shading);
});

test("Lesotho is marked only when the outline is finished", () => {
  expect(drawnAt(20, null).lesotho).toBe(0);
  expect(drawnAt(1.2, 1).lesotho).toBe(0);
  expect(drawnAt(21, 20).lesotho).toBe(1);
});

test("Lesotho sits inside the southern end of the continent", () => {
  const xs = LESOTHO_ON_MAP.filter((_, i) => i % 2 === 0), ys = LESOTHO_ON_MAP.filter((_, i) => i % 2);
  expect(Math.min(...ys)).toBeGreaterThan(900);
  expect(Math.max(...ys)).toBeLessThan(950);
  expect(Math.min(...xs)).toBeGreaterThan(600);
  expect(Math.max(...xs)).toBeLessThan(660);
  expect(AFRICA.outlines).toHaveLength(2);
});
