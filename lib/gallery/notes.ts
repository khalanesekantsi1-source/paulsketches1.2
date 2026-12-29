import type { Quad } from "./quad";

export type NoteStep = { x: number; y: number; scale: number; turn: number; opacity: number };

const STEPS = 18;
/** Notes are drawn for an entrance this wide. */
const DOOR_WIDTH = 274;
/** Kept clear for the header, and at the sides. */
const HEADER = 84, SIDE = 20;
/** Where they come from: down the corridor, as shares of the entrance's width and height. */
const SOURCE = { u: 0.6, v: 0.6 };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, least: number, most: number) => Math.min(most, Math.max(least, x));
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** The same every time for the same number. */
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** The way the `n`th note drifts out of the entrance: small and faint at first, then up past the frame, where it fades. */
export function noteFlight(door: Quad, screenWidth: number, n: number): NoteStep[] {
  const [a, b, c, d] = door;
  const size = (b.x - a.x) / DOOR_WIDTH;
  const onScreen = (u: number, v: number) => ({
    x: clamp(mix(mix(a.x, b.x, u), mix(d.x, c.x, u), v), SIDE, screenWidth - SIDE),
    y: Math.max(HEADER, mix(mix(a.y, b.y, u), mix(d.y, c.y, u), v)),
  });
  const u = n % 2 ? mix(0.66, 1.13, chance(n)) : mix(-0.13, 0.36, chance(n));
  // The outermost can stop beside the frame. The others would still be in front of the corridor there.
  const v = u > 1.05 || u < -0.05 ? mix(-0.12, 0.4, chance(n + 9)) : mix(-0.2, -0.1, chance(n + 9));
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS, along = t ** 0.85;
    return {
      ...onScreen(mix(SOURCE.u, u, along) + Math.sin(t * 9) * 0.025 * (1 - t), mix(SOURCE.v, v, along) + Math.sin(t * 7 + n) * 0.018 * (1 - t)),
      scale: size * mix(0.3, 1.08, along),
      turn: Math.sin(t * 8 + n) * 0.22,
      opacity: smooth(t / 0.12) * smooth((1 - t) / 0.18),
    };
  });
}

const LEAST_MS = 650, MOST_MS = 1800;
const LOUDER = 1.2;

/** Says when to let a note go, given how loud the music is: as one is played, or after a while without. */
export function listenForNotes() {
  let usual = 0, last = -Infinity;
  return (loudness: number, now: number): boolean => {
    const struck = loudness > usual * LOUDER && loudness > 0.001;
    usual += (loudness - usual) * 0.3;
    const waited = now - last;
    if (waited < LEAST_MS || (!struck && waited < MOST_MS)) return false;
    last = now;
    return true;
  };
}
