import { expect, test } from "vitest";
import { restingPlace } from "./rest";

const within = ({ x, y, size }: { x: number; y: number; size: number }, width: number, height: number) =>
  x >= 0 && y >= 64 && x + size <= width && y + size <= height;

test("on a phone the drawing waits above the heading", () => {
  const place = restingPlace({ width: 402, height: 770 }, { right: 220, top: 445 });
  expect(within(place, 402, 445)).toBe(true);
  expect(place.x + place.size / 2).toBeCloseTo(201);
  expect(place.size).toBeGreaterThan(250);
});

test("on a wide screen it waits beside the heading, where the entrance will be", () => {
  const place = restingPlace({ width: 1280, height: 720 }, { right: 606, top: 420 });
  expect(place.x).toBeGreaterThan(606);
  expect(within(place, 1280, 720)).toBe(true);
});

test("on a phone held sideways it still fits", () => {
  const place = restingPlace({ width: 844, height: 390 }, { right: 330, top: 210 });
  expect(place.x).toBeGreaterThan(330);
  expect(within(place, 844, 390)).toBe(true);
});
