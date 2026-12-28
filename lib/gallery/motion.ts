import type { Hung, Point } from "./plan";
import type { Size } from "./types";

const WALKING_KEYS = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
const MARGIN = 1.15;
/** Close enough to a piece's viewing spot to count as standing at it. */
const AT_PIECE = 0.5;

/** 4 metres a second, but never abrupt and never a long wait. */
export function travelSeconds(metres: number): number {
  return Math.min(4, Math.max(0.9, metres / 4));
}

/**
 * How far back to stand so a piece fits. `fovDegrees` is vertical, `screenAspect` is width over
 * height, and the free sizes are the 0 to 1 share of the screen that nothing covers.
 */
export function viewDistance(
  size: Size,
  fovDegrees: number,
  screenAspect: number,
  freeWidth: number,
  freeHeight: number,
): number {
  const perMetre = 2 * Math.tan((fovDegrees * Math.PI) / 360);
  return Math.max(
    (size.height * MARGIN) / (perMetre * freeHeight),
    (size.width * MARGIN) / (perMetre * screenAspect * freeWidth),
  );
}

/** The shortest signed angle between two headings. */
export function turn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** The piece before or after `slug`, going round at the ends. With no piece in view, the nearest one. */
export function neighbour(hung: Hung[], slug: string | null, from: Point, step: 1 | -1): Hung | null {
  if (!hung.length) return null;
  let index = hung.findIndex((h) => h.work.slug === slug);
  if (index < 0) {
    const distance = (h: Hung) => Math.hypot(h.stand.x - from.x, h.stand.z - from.z);
    index = hung.reduce((best, h, i) => (distance(h) < distance(hung[best]) ? i : best), 0);
    if (distance(hung[index]) > AT_PIECE) return hung[index];
  }
  return hung[(index + step + hung.length) % hung.length];
}

/** Whether a key press should move the visitor, rather than type, scroll a menu or run a shortcut. */
export function shouldWalk(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (!WALKING_KEYS.has(event.key.toLowerCase())) return false;
  const target = event.target as HTMLElement | null;
  if (!target) return true;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable) return false;
  return !target.closest?.("[role=menu],[role=dialog]");
}
