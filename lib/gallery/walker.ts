import { panelCover, travelSeconds, turn, viewDistance } from "./motion";
import {
  alongCorridor, canStand, CORRIDOR_RADIUS, corridorDistance, EASEL_LEAN, nearestStand, offsetFrom, placeAt, route,
  type Doorway, type Hung, type Place, type Plan, type Point, type Pose,
} from "./plan";
import type { StageEvent, StageState } from "./stage";

/**
 * Heading and pitch are radians, clockwise from -z and up from level. `shift` slides the picture up
 * the screen and `side` slides it left, in half screens, without tilting it: upright frames stay upright.
 */
export type Eye = Pose & { pitch: number; shift: number; side: number };
export type ScreenSize = { width: number; height: number };

export const EYE_HEIGHT = 1.65;
const WALK_SPEED = 2.4;
const TURN_SPEED = 1.4;
const MAX_PITCH = (35 * Math.PI) / 180;
const ENTER_SECONDS = 2.5;
const LEAVE_SECONDS = 1.8;
/** The veil takes this long to close, and again to open. Matches the page's CSS. */
export const VEIL_SECONDS = 0.25;
const OUTSIDE = 6.5;
const HALF_ENTRANCE = 1.2;
const START = 1.5;
/** Someone this close to the entrance, still heading out, has left. */
const WAY_OUT = 0.65;
/** How far beyond a doorway going through it leads. */
const PAST_DOORWAY = 2.6;
/** Pixels the controls cover while a piece is in view, with a little air. */
const COVERED_TOP = 70;
const COVERED_BOTTOM = 124;
const PANEL_AIR = 16;
/** On a very short screen the piece still gets this share of it. */
const LEAST_FREE = 0.4;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const smooth = (from: number, to: number, v: number) => ease(clamp((v - from) / (to - from), 0, 1));
/** How much of a gap to close this frame, whatever the frame rate. */
const settle = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

type Glide = { from: Eye; to: Eye; elapsed: number; seconds: number; done: () => void };
type Fade = { elapsed: number; middle: (() => void) | null; done?: () => void };
type Travel = { points: Point[]; total: number; elapsed: number; seconds: number; done?: () => void };

type WalkerOptions = {
  plan: Plan;
  screen: ScreenSize;
  reducedMotion: () => boolean;
  send: (event: StageEvent) => void;
  setVeiled: (veiled: boolean) => void;
  /** The visitor walked out through the entrance. */
  exit: () => void;
  /** Where they stood when the view had to be made again. */
  resumeAt?: Point;
};

/** Where the visitor is and what they see. Knows nothing about how it is drawn. */
export class Walker {
  eye: Eye;
  private plan: Plan;
  private screen: ScreenSize;
  private readonly options: WalkerOptions;
  private state: StageState = { stage: "landing", slug: null };
  private started = false;
  /** Where the visitor means to look. The eye follows a moment behind. */
  /** How much of the aim's pitch comes from the piece in view rather than the visitor. */
  private tilt = 0;
  private aim = { heading: 0, pitch: 0, shift: 0, side: 0 };
  private keys = new Set<string>();
  private pace = { ahead: 0, right: 0 };
  private scrolled = 0;
  /** Keep the piece in view framed, until the visitor looks away. */
  private framed = false;
  private glide: Glide | null = null;
  private fade: Fade | null = null;
  private travel: Travel | null = null;

  constructor(options: WalkerOptions) {
    this.options = options;
    this.plan = options.plan;
    this.screen = options.screen;
    const { resumeAt } = options;
    this.eye = resumeAt && canStand(this.plan, resumeAt) ? { ...this.arrivalIn(placeAt(this.plan, resumeAt)), ...resumeAt } : this.landingEye();
    this.lookStraight();
  }

  /** Vertical, in degrees. Tall screens need a wider view to see both walls. */
  get fov(): number {
    return this.screen.width < this.screen.height ? 75 : 60;
  }

  setPlan(plan: Plan) {
    this.plan = plan;
  }

  setScreen(screen: ScreenSize) {
    this.screen = screen;
    if (this.state.stage === "viewing") this.framed = true;
  }

  /** Reacts to the visitor's stage changing. */
  follow(state: StageState) {
    const previous = this.state;
    this.state = state;
    if (state.stage === previous.stage && state.slug === previous.slug) return;
    if (state.stage !== "viewing") this.framed = false;
    if (state.stage === "entering") this.enter();
    else if (state.stage === "leaving") this.leave();
    else if (state.stage === "viewing") this.approach();
  }

  walkTo(point: Point) {
    if (!this.canMove()) return;
    if (point.z > 0 && Math.abs(point.x) < 20) return this.walkOut();
    if (this.state.stage === "viewing") this.options.send({ type: "CLOSE" });
    if (this.options.reducedMotion()) {
      const stand = nearestStand(this.plan, point);
      this.startFade(() => this.place({ ...this.eye, ...stand }));
      return;
    }
    this.startTravel(point);
  }

  /** Jumps to a space chosen on the map. */
  goTo(place: Place) {
    if (!this.canMove()) return;
    if (this.state.stage === "viewing") this.options.send({ type: "CLOSE" });
    this.startFade(() => this.place(this.arrivalIn(place)));
  }

  /** Walks through a doorway to the space on its other side. */
  passThrough(doorway: Doorway) {
    if (!this.canMove()) return;
    if (doorway.id === "entrance") return this.walkOut();
    if (this.state.stage === "viewing") this.options.send({ type: "CLOSE" });
    const { x, z, heading } = doorway;
    const beyond = (this.eye.x - x) * Math.sin(heading) - (this.eye.z - z) * Math.cos(heading) > 0;
    const to = nearestStand(this.plan, offsetFrom(doorway, beyond ? -PAST_DOORWAY : PAST_DOORWAY));
    if (this.options.reducedMotion())
      this.startFade(() => this.place({ ...to, heading: heading + (beyond ? Math.PI : 0), pitch: 0, shift: 0, side: 0 }));
    else this.startTravel(to);
  }

  private walkOut() {
    if (this.state.stage === "viewing") this.options.send({ type: "CLOSE" });
    if (this.options.reducedMotion()) return this.options.exit();
    this.startTravel(alongCorridor(0), () => this.options.exit());
  }

  drag(dx: number, dy: number) {
    if (!this.canMove()) return;
    this.interrupt();
    const perPixel = (this.fov * Math.PI) / 180 / this.screen.height;
    this.tilt = 0;
    this.aim.heading -= dx * perPixel;
    this.aim.pitch = clamp(this.aim.pitch + dy * perPixel, -MAX_PITCH, MAX_PITCH);
  }

  scroll(metres: number) {
    if (!this.canMove()) return;
    this.walkOff();
    this.scrolled = clamp(this.scrolled + metres, -3, 3);
  }

  hold(key: string, down: boolean) {
    const name = key.toLowerCase();
    if (!down) {
      this.keys.delete(name);
      return;
    }
    if (!this.canMove()) return;
    this.interrupt();
    this.keys.add(name);
  }

  releaseKeys() {
    this.keys.clear();
  }

  /** Moves on by `dt` seconds. Returns whether anything is still moving. */
  update(dt: number): boolean {
    this.started = true;
    const before = { ...this.eye };
    if (this.fade) this.runFade(dt);
    if (this.glide) this.runGlide(dt);
    else if (this.state.stage === "landing") this.place(this.landingEye());
    else if (this.travel) this.runTravel(dt);
    else if (this.framed) {
      // During a fade the view holds still until the veil has closed.
      if (!this.fade?.middle) this.runFramed(dt);
    }
    else if (this.canMove()) this.runWalk(dt);

    if (!this.glide) {
      if (!this.framed && !this.travel) {
        this.aim.shift -= this.aim.shift * settle(dt, 0.2);
        this.aim.side -= this.aim.side * settle(dt, 0.2);
        const level = this.tilt * settle(dt, 0.2);
        this.aim.pitch -= level;
        this.tilt -= level;
      }
      const follow = settle(dt, 0.06);
      this.eye.shift += (this.aim.shift - this.eye.shift) * follow;
      this.eye.side += (this.aim.side - this.eye.side) * follow;
      this.eye.heading += turn(this.eye.heading, this.aim.heading) * follow;
      this.eye.pitch += (this.aim.pitch - this.eye.pitch) * follow;
    }
    return (
      Boolean(this.fade || this.glide || this.travel || this.keys.size) ||
      gap(before, this.eye) > 1e-4 ||
      Math.abs(before.heading - this.eye.heading) > 1e-4 ||
      Math.abs(before.pitch - this.eye.pitch) > 1e-4 ||
      Math.abs(before.shift - this.eye.shift) > 1e-4 ||
      Math.abs(before.side - this.eye.side) > 1e-4
    );
  }

  private canMove() {
    return this.state.stage === "inside" || this.state.stage === "viewing";
  }

  /** Means to look exactly where the eye already does. */
  private lookStraight() {
    const { heading, pitch, shift, side } = this.eye;
    this.aim = { heading, pitch, shift, side };
    this.tilt = 0;
  }

  private place(eye: Eye) {
    this.eye = { ...eye };
    this.lookStraight();
    this.pace = { ahead: 0, right: 0 };
    this.scrolled = 0;
    this.travel = null;
  }

  private interrupt() {
    this.travel = null;
    this.framed = false;
    this.scrolled = 0;
  }

  private walkOff() {
    this.travel = null;
    this.framed = false;
    if (this.state.stage === "viewing") this.options.send({ type: "CLOSE" });
  }

  /** Outside the entrance, looking in. The doorway sits clear of the landing page's text. */
  private landingEye(): Eye {
    const tall = this.screen.width < this.screen.height;
    return tall
      ? { x: 0, z: OUTSIDE, heading: 0, pitch: -0.2, shift: 0, side: 0 }
      : { x: 0, z: OUTSIDE, heading: -0.3, pitch: 0.03, shift: 0, side: 0 };
  }

  private startEye(): Eye {
    return { ...alongCorridor(START), pitch: 0, shift: 0, side: 0 };
  }

  private arrivalIn(place: Place): Eye {
    if (place === 0) return this.startEye();
    if (place === "rotunda") return { ...this.plan.rotunda, ...offsetFrom(this.plan.rotunda, -5.4), pitch: 0, shift: 0, side: 0 };
    const { centre } = this.plan.rooms.find((room) => room.id === place)!;
    return { ...centre, ...nearestStand(this.plan, offsetFrom(centre, -5)), pitch: 0, shift: 0, side: 0 };
  }

  private enter() {
    this.cancelMoves();
    // Came back before the way out had begun: carry on from where they stand.
    if (canStand(this.plan, this.eye) && corridorDistance(this.eye) > START) {
      this.options.send({ type: "ARRIVED" });
      return;
    }
    const arrive = () => this.options.send({ type: "ARRIVED" });
    if (this.options.reducedMotion()) {
      this.startFade(() => this.place(this.startEye()), arrive);
      return;
    }
    const share = clamp(gap(this.eye, this.startEye()) / (OUTSIDE + START), 0.4, 1);
    this.startGlide(this.startEye(), ENTER_SECONDS * share, arrive);
  }

  private leave() {
    this.cancelMoves();
    const left = () => this.options.send({ type: "LEFT" });
    // Already heading out: carry on into the page rather than turn round and back away.
    if (this.options.reducedMotion() || Math.cos(this.eye.heading) < 0) {
      this.startFade(() => this.place(this.landingEye()), left);
    } else if (this.canBackOut()) {
      this.startGlide(this.landingEye(), LEAVE_SECONDS, left);
    } else {
      this.startFade(() => {
        this.place(this.startEye());
        this.startGlide(this.landingEye(), LEAVE_SECONDS - VEIL_SECONDS, left);
      });
    }
  }

  /** Near enough to the entrance that a straight line leads out through the doorway. */
  private canBackOut() {
    const { x, z } = this.eye;
    if (z > 0) return true;
    if (corridorDistance(this.eye) > 5 || placeAt(this.plan, this.eye) !== 0) return false;
    return Math.abs(x * (OUTSIDE / (OUTSIDE - z))) < HALF_ENTRANCE;
  }

  private approach() {
    this.cancelMoves();
    const piece = this.piece();
    if (!piece) return;
    const outside = !canStand(this.plan, this.eye);
    const jump = () => this.place(this.viewOf(piece));
    this.framed = true;
    if (!this.started) jump();
    else if (outside || this.options.reducedMotion()) this.startFade(jump);
    else this.startTravel(this.viewOf(piece));
  }

  private piece(): Hung | undefined {
    return this.plan.hung.find((h) => h.work.slug === this.state.slug);
  }

  /** Square on to a piece, as close as shows all of it in the part of the screen left clear. */
  private viewOf(piece: Hung): Eye {
    const { fov, screen } = this;
    const panel = panelCover(screen);
    const right = panel.right && panel.right + PANEL_AIR;
    const bottom = panel.bottom ? panel.bottom + PANEL_AIR : COVERED_BOTTOM;
    const free = (covered: number, of: number) => Math.max(LEAST_FREE, 1 - covered / of);
    const back = Math.max(1.1, viewDistance(
      piece.size, fov, screen.width / screen.height, free(right, screen.width), free(COVERED_TOP + bottom, screen.height)));
    const stand = nearestStand(this.plan, offsetFrom({ ...piece.at, heading: piece.facing }, back));
    const pitch = piece.easel ? -EASEL_LEAN : 0;
    const height = Math.tan(Math.atan2(piece.y - EYE_HEIGHT, gap(stand, piece.at)) - pitch) / Math.tan((fov * Math.PI) / 360);
    return { ...stand, heading: piece.facing + Math.PI, pitch, shift: (bottom - COVERED_TOP) / screen.height - height, side: right / screen.width };
  }

  private cancelMoves() {
    this.glide = null;
    this.travel = null;
    this.keys.clear();
    this.scrolled = 0;
    if (this.fade) this.options.setVeiled(false);
    this.fade = null;
  }

  private startGlide(to: Eye, seconds: number, done: () => void) {
    this.glide = { from: { ...this.eye }, to, elapsed: 0, seconds, done };
  }

  private runGlide(dt: number) {
    const glide = this.glide!;
    glide.elapsed += dt;
    const t = ease(clamp(glide.elapsed / glide.seconds, 0, 1));
    const { from, to } = glide;
    this.eye = {
      x: mix(from.x, to.x, t),
      z: mix(from.z, to.z, t),
      heading: from.heading + turn(from.heading, to.heading) * t,
      pitch: mix(from.pitch, to.pitch, t),
      shift: mix(from.shift, to.shift, t),
      side: mix(from.side, to.side, t),
    };
    this.lookStraight();
    if (glide.elapsed < glide.seconds) return;
    this.glide = null;
    glide.done();
  }

  private startFade(middle: () => void, done?: () => void) {
    this.travel = null;
    this.options.setVeiled(true);
    this.fade = { elapsed: 0, middle, done };
  }

  private runFade(dt: number) {
    const fade = this.fade!;
    fade.elapsed += dt;
    if (fade.middle && fade.elapsed >= VEIL_SECONDS) {
      const { middle } = fade;
      fade.middle = null;
      middle();
      this.options.setVeiled(false);
    }
    if (fade.elapsed < VEIL_SECONDS * 2) return;
    this.fade = null;
    fade.done?.();
  }

  private startTravel(to: Point, done?: () => void) {
    this.scrolled = 0;
    const points = [{ x: this.eye.x, z: this.eye.z }, ...route(this.plan, this.eye, to)];
    const total = points.slice(1).reduce((sum, p, i) => sum + gap(p, points[i]), 0);
    this.travel = { points, total, elapsed: 0, seconds: travelSeconds(total), done };
  }

  private pointAlong(points: Point[], metres: number): Point {
    let left = metres;
    for (let i = 1; i < points.length; i++) {
      const leg = gap(points[i], points[i - 1]);
      if (left <= leg && leg > 0) {
        const t = left / leg;
        return { x: mix(points[i - 1].x, points[i].x, t), z: mix(points[i - 1].z, points[i].z, t) };
      }
      left -= leg;
    }
    return points[points.length - 1];
  }

  private runTravel(dt: number) {
    const travel = this.travel!;
    travel.elapsed += dt;
    const t = ease(clamp(travel.elapsed / travel.seconds, 0, 1));
    const { points, total } = travel;
    const here = this.pointAlong(points, t * total);
    this.eye.x = here.x;
    this.eye.z = here.z;

    const next = this.pointAlong(points, Math.min(total, t * total + 2.5));
    const far = total > 1.5 && gap(here, next) > 1;
    const ahead = far ? Math.atan2(next.x - here.x, here.z - next.z) : this.aim.heading;
    const piece = this.piece();
    let heading = ahead;
    let shift = 0, side = 0, pitch = 0;
    if (piece) {
      const view = this.viewOf(piece);
      const arriving = far ? smooth(0.5, 1, t) : 1;
      heading = ahead + turn(ahead, view.heading) * arriving;
      shift = view.shift * arriving;
      side = view.side * arriving;
      pitch = view.pitch * arriving;
    }
    const follow = settle(dt, 0.22);
    this.aim.heading += turn(this.aim.heading, heading) * follow;
    this.aim.pitch += (pitch - this.aim.pitch) * follow;
    this.tilt = this.aim.pitch;
    this.aim.shift += (shift - this.aim.shift) * follow;
    this.aim.side += (side - this.aim.side) * follow;
    if (travel.elapsed < travel.seconds) return;
    this.travel = null;
    travel.done?.();
  }

  private runFramed(dt: number) {
    const piece = this.piece();
    if (!piece) return;
    const view = this.viewOf(piece);
    const follow = settle(dt, 0.2);
    this.eye.x += (view.x - this.eye.x) * follow;
    this.eye.z += (view.z - this.eye.z) * follow;
    this.aim.heading += turn(this.aim.heading, view.heading) * follow;
    this.aim.pitch += (view.pitch - this.aim.pitch) * follow;
    this.tilt = this.aim.pitch;
    this.aim.shift += (view.shift - this.aim.shift) * follow;
    this.aim.side += (view.side - this.aim.side) * follow;
  }

  private runWalk(dt: number) {
    const held = (...names: string[]) => (names.some((name) => this.keys.has(name)) ? 1 : 0);
    this.aim.heading += (held("arrowright") - held("arrowleft")) * TURN_SPEED * dt;

    let ahead = held("w", "arrowup") - held("s", "arrowdown");
    let right = held("d") - held("a");
    const length = Math.hypot(ahead, right) || 1;
    const follow = settle(dt, 0.1);
    this.pace.ahead += ((ahead / length) * WALK_SPEED - this.pace.ahead) * follow;
    this.pace.right += ((right / length) * WALK_SPEED - this.pace.right) * follow;
    ahead = this.pace.ahead * dt;
    right = this.pace.right * dt;

    const scrolled = clamp(this.scrolled, -WALK_SPEED * dt, WALK_SPEED * dt);
    this.scrolled -= scrolled;
    ahead += scrolled;
    if (Math.hypot(ahead, right) < 1e-5) return;
    if (this.state.stage === "viewing") this.walkOff();

    const from = { x: this.eye.x, z: this.eye.z };
    // Beyond a wall, the closest open spot is alongside it, so visitors slide rather than stick.
    const wanted = offsetFrom(this.eye, ahead, right);
    if (wanted.z > -WAY_OUT && wanted.z > from.z && Math.abs(wanted.x) < HALF_ENTRANCE) {
      this.releaseKeys();
      this.options.exit();
      return;
    }
    const to = nearestStand(this.plan, wanted);
    this.eye.x = to.x;
    this.eye.z = to.z;
    if (placeAt(this.plan, from) === 0 && placeAt(this.plan, to) === 0) {
      const curve = (corridorDistance(to) - corridorDistance(from)) / CORRIDOR_RADIUS;
      this.aim.heading += curve;
      this.eye.heading += curve;
    }
  }
}
