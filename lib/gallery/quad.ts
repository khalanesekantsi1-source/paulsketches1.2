/** Pixels on the screen. */
export type Spot = { x: number; y: number };
/** Corners clockwise from the top left. */
export type Quad = [Spot, Spot, Spot, Spot];

/** Where the things the landing page points at are on the screen. */
export type Landmarks = { door: Quad; mural: Quad | null };

/**
 * The CSS matrix that lays a flat `width` by `height` box, transformed from its top left corner, onto four corners.
 * This is the usual square-to-quadrilateral projection.
 */
export function matrixFor(width: number, height: number, [a, b, c, d]: Quad): number[] {
  const dx1 = b.x - c.x, dx2 = d.x - c.x, dx3 = a.x - b.x + c.x - d.x;
  const dy1 = b.y - c.y, dy2 = d.y - c.y, dy3 = a.y - b.y + c.y - d.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det;
  return [
    (b.x - a.x + g * b.x) / width, (b.y - a.y + g * b.y) / width, 0, g / width,
    (d.x - a.x + h * d.x) / height, (d.y - a.y + h * d.y) / height, 0, h / height,
    0, 0, 1, 0,
    a.x, a.y, 0, 1,
  ];
}

/** Where a matrix puts a point. */
export function onto(m: number[], x: number, y: number): Spot {
  const w = m[3] * x + m[7] * y + m[15];
  return { x: (m[0] * x + m[4] * y + m[12]) / w, y: (m[1] * x + m[5] * y + m[13]) / w };
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Matrices that carry an upright box onto a surface in even steps of time, each measured from the box's own corner.
 * `own` is where the page itself puts the box, when it is seen somewhere else.
 */
export function flight(
  box: Quad,
  to: Quad,
  steps: number,
  own = { ...box[0], width: box[1].x - box[0].x, height: box[3].y - box[0].y },
): number[][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = ease(i / steps);
    const now = box.map((from, n) => ({
      x: from.x + (to[n].x - from.x) * t - own.x,
      y: from.y + (to[n].y - from.y) * t - own.y,
    })) as Quad;
    return matrixFor(own.width, own.height, now);
  });
}
