import type { Hung, Point } from "./plan";
import type { Size } from "./types";

const WALKING_KEYS = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
/** Two taps closer together than this are one double tap. */
export const DOUBLE_TAP_MS = 320;
const MARGIN = 1.15;
/** Closer than this to where a piece was closed, the visitor is still standing at it. */
const STILL_THERE = 0.5;

/** The piece last closed, and where the visitor stood. */
export type Closed = { slug: string; at: Point };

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

/**
 * How much of the screen the panel about a piece covers, in pixels. It stands on the right, or rises
 * from the bottom of tall, narrow screens. The page's `beside` variant and panel sizes match.
 */
export function panelCover({ width, height }: { width: number; height: number }) {
  return width >= 900 || width > height
    ? { right: Math.min(400, width * 0.42), bottom: 0 }
    : { right: 0, bottom: height * 0.45 };
}

/** The shortest signed angle between two headings. */
export function turn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * The piece before or after the one in view, going round at the ends. With none in view it carries on
 * from the piece just closed, or starts at the nearest.
 */
export function neighbour(
  hung: Hung[],
  slug: string | null,
  from: Point,
  step: 1 | -1,
  closed: Closed | null = null,
): Hung | null {
  if (!hung.length) return null;
  const distance = (p: Point) => Math.hypot(p.x - from.x, p.z - from.z);
  const current = slug ?? (closed && distance(closed.at) < STILL_THERE ? closed.slug : null);
  const index = hung.findIndex((h) => h.work.slug === current);
  if (index < 0) return hung.reduce((best, h) => (distance(h.stand) < distance(best.stand) ? h : best));
  return hung[(index + step + hung.length) % hung.length];
}

/** Whether a key press should move the visitor, rather than type, scroll a menu or run a shortcut. */
export function shouldWalk(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (!WALKING_KEYS.has(event.key.toLowerCase())) return false;
  const target = event.target as HTMLElement | null;
  if (!target) return true;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable) return false;
  return !target.closest?.("[role=menu],[role=dialog],aside");
}
