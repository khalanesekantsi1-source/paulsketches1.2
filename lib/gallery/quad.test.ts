import { expect, test } from "vitest";
import { flight, matrixFor, onto, type Quad } from "./quad";

const wall: Quad = [{ x: 40, y: 90 }, { x: 300, y: 120 }, { x: 310, y: 420 }, { x: 30, y: 460 }];
const box: Quad = [{ x: 100, y: 50 }, { x: 500, y: 50 }, { x: 500, y: 450 }, { x: 100, y: 450 }];

test("a flat box is laid exactly onto a surface seen at an angle", () => {
  const m = matrixFor(400, 200, wall);
  const corners = [[0, 0], [400, 0], [400, 200], [0, 200]] as const;
  corners.forEach(([x, y], i) => {
    const at = onto(m, x, y);
    expect(at.x).toBeCloseTo(wall[i].x, 4);
    expect(at.y).toBeCloseTo(wall[i].y, 4);
  });
});

test("a flight starts where the box is and ends on the surface", () => {
  const path = flight(box, wall, 10);
  expect(path).toHaveLength(11);
  const start = onto(path[0], 0, 0), end = onto(path[10], 400, 400);
  // Measured from the box's own corner, which is where its transform starts from.
  expect(start.x).toBeCloseTo(0, 4);
  expect(start.y).toBeCloseTo(0, 4);
  expect(end.x + 100).toBeCloseTo(wall[2].x, 4);
  expect(end.y + 50).toBeCloseTo(wall[2].y, 4);
});

test("it leaves and lands gently", () => {
  const xs = flight(box, wall, 20).map((m) => onto(m, 0, 0).x);
  const step = (i: number) => Math.abs(xs[i + 1] - xs[i]);
  expect(step(0)).toBeLessThan(step(9));
  expect(step(19)).toBeLessThan(step(9));
});

test("a box that was moved and shrunk starts its flight from where it is seen", () => {
  const own = { x: 10, y: 20, width: 800, height: 800 };
  const path = flight(box, wall, 10, own);
  const start = onto(path[0], 800, 800), end = onto(path[10], 0, 0);
  expect(start.x + 10).toBeCloseTo(box[2].x, 4);
  expect(start.y + 20).toBeCloseTo(box[2].y, 4);
  expect(end.x + 10).toBeCloseTo(wall[0].x, 4);
  expect(end.y + 20).toBeCloseTo(wall[0].y, 4);
});
