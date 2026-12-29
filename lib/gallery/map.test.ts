import { expect, test } from "vitest";
import { AFRICA, drawnAt, FINISH_SECONDS, HERE, LESOTHO, MAP, OUTLINE_SECONDS } from "./map";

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

test("Lesotho is coloured only when the outline is finished", () => {
  expect(drawnAt(20, null).colour).toBe(0);
  expect(drawnAt(1.2, 1).colour).toBe(0);
  expect(drawnAt(21, 20).colour).toBe(1);
});

const box = (points: number[]) => {
  const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2);
  const [left, right, top, foot] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { left, right, top, foot, width: right - left, height: foot - top };
};

test("Lesotho fills the drawing", () => {
  const { left, right, top, foot, width, height } = box(LESOTHO);
  expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(MAP.width);
  expect(foot).toBeLessThanOrEqual(MAP.height);
  expect(width / MAP.width).toBeGreaterThan(0.9);
  expect(height / MAP.height).toBeGreaterThan(0.9);
});

test("Africa is a small map beside it, and the two never touch", () => {
  const africa = box(AFRICA.flat());
  expect(africa.height).toBeLessThan(MAP.height * 0.3);
  expect(africa.right).toBeLessThanOrEqual(MAP.width);
  expect(africa.foot).toBeLessThanOrEqual(MAP.height);
  for (let i = 0; i < LESOTHO.length; i += 2)
    expect(LESOTHO[i] > africa.left - 15 && LESOTHO[i + 1] > africa.top - 15).toBe(false);
});

test("Lesotho is marked near the southern end of Africa", () => {
  const africa = box(AFRICA.flat());
  expect((HERE.y - africa.top) / africa.height).toBeCloseTo(0.927, 2);
  expect((HERE.x - africa.left) / africa.width).toBeCloseTo(0.66, 1);
});
