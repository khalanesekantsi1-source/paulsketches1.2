import { beforeEach, describe, expect, test } from "vitest";
import { alongCorridor, buildPlan, canStand, EASEL_LEAN, nearestStand, placeAt, type Plan, type Point } from "./plan";
import { nextStage, type StageEvent, type StageState } from "./stage";
import type { GalleryWork, RoomId } from "./types";
import { Walker } from "./walker";

const WIDE = { width: 1280, height: 800 };
const TALL = { width: 390, height: 844 };
const FRAME = 1 / 60;

function works(room: RoomId, n: number): GalleryWork[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${room}-${i}`, slug: `${room}-${i}`, title: "Work", artistName: "Artist", category: null, medium: null,
    widthCm: 60, heightCm: 80, status: "available", room, slot: i, imagePath: null, isCopy: false,
    description: null, price: null, currency: "LSL", artistId: "owner", profileId: null,
  }));
}

/** A visitor wired to the real stage rules, as the page wires them. */
function visit({ reducedMotion = false, plan = buildPlan([...works(0, 9), ...works(1, 4), ...works(3, 4)], {}), screen = WIDE } = {}) {
  let state: StageState = { stage: "landing", slug: null };
  let veiled = false;
  let exits = 0;
  const send = (event: StageEvent) => {
    const next = nextStage(state, event);
    if (next === state) return;
    state = next;
    walker.follow(state);
  };
  const walker = new Walker({ plan, screen, reducedMotion: () => reducedMotion, send, setVeiled: (on) => { veiled = on; }, exit: () => { exits++; send({ type: "LEAVE" }); } });
  const trail: Point[] = [];
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += FRAME) {
      walker.update(FRAME);
      trail.push({ x: walker.eye.x, z: walker.eye.z });
    }
  };
  return { walker, send, run, trail, plan, stage: () => state.stage, veiled: () => veiled, exits: () => exits };
}

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const biggestStep = (trail: Point[]) => Math.max(...trail.slice(1).map((p, i) => gap(p, trail[i])));

function expectFacing(walker: Walker, plan: Plan, slug: string) {
  const piece = plan.hung.find((h) => h.work.slug === slug)!;
  const bearing = Math.atan2(piece.at.x - walker.eye.x, -(piece.at.z - walker.eye.z));
  expect(Math.cos(walker.eye.heading - bearing)).toBeGreaterThan(0.99);
}

describe("picking up where the visitor was", () => {
  const plan = buildPlan([...works(0, 9), ...works(1, 4)], {});
  const resumed = (resumeAt: Point) =>
    new Walker({ plan, screen: WIDE, reducedMotion: () => false, send: () => {}, setVeiled: () => {}, exit: () => {}, resumeAt });

  test("they stand where they stood", () => {
    const stood = alongCorridor(9, 1);
    expect(gap(resumed(stood).eye, stood)).toBeLessThan(0.01);
    const { centre } = plan.rooms.find((room) => room.id === 1)!;
    expect(placeAt(plan, resumed(nearestStand(plan, centre)).eye)).toBe(1);
  });

  test("somewhere nobody can stand means the start", () => {
    expect(resumed({ x: 500, z: 500 }).eye.z).toBeCloseTo(6.5);
  });
});

describe("going in and out", () => {
  test("the walk in takes 2.5 seconds and ends in the corridor", () => {
    const v = visit();
    v.run(0.5);
    expect(v.walker.eye.z).toBeCloseTo(6.5);
    v.send({ type: "ENTER" });
    v.run(2.4);
    expect(v.stage()).toBe("entering");
    v.run(0.2);
    expect(v.stage()).toBe("inside");
    expect(canStand(v.plan, v.walker.eye)).toBe(true);
    expect(biggestStep(v.trail)).toBeLessThan(0.15);
  });

  test("leaving from the entrance backs out without a cut", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    v.trail.length = 0;
    v.send({ type: "LEAVE" });
    v.run(1.9);
    expect(v.stage()).toBe("landing");
    expect(v.walker.eye.z).toBeCloseTo(6.5);
    expect(biggestStep(v.trail)).toBeLessThan(0.2);
  });

  test("leaving from deep inside fades to the entrance first, in 1.8 seconds", () => {
    const v = visit();
    v.send({ type: "VIEW", slug: "3-2" });
    v.run(1);
    v.send({ type: "LEAVE" });
    v.run(0.1);
    expect(v.veiled()).toBe(true);
    v.run(1.8);
    expect(v.veiled()).toBe(false);
    expect(v.stage()).toBe("landing");
    expect(v.walker.eye.z).toBeCloseTo(6.5);
  });

  test("changing your mind halfway turns round from where you are", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(1.2);
    v.send({ type: "LEAVE" });
    v.run(0.4);
    v.send({ type: "ENTER" });
    v.run(3);
    expect(v.stage()).toBe("inside");
    expect(biggestStep(v.trail)).toBeLessThan(0.2);
  });

  test("changing your mind before the fade lifts leaves you where you were", () => {
    const v = visit();
    v.send({ type: "VIEW", slug: "3-2" });
    v.run(1);
    const before = { ...v.walker.eye };
    v.send({ type: "LEAVE" });
    v.run(0.05);
    v.send({ type: "ENTER" });
    v.run(0.5);
    expect(v.stage()).toBe("inside");
    expect(v.veiled()).toBe(false);
    expect(gap(v.walker.eye, before)).toBeLessThan(0.1);
  });

  test("with reduced motion, moves are fades", () => {
    const v = visit({ reducedMotion: true });
    v.send({ type: "ENTER" });
    v.run(0.5);
    expect(v.stage()).toBe("inside");
    v.send({ type: "VIEW", slug: "3-0" });
    v.run(0.5);
    expectFacing(v.walker, v.plan, "3-0");
    v.send({ type: "LEAVE" });
    v.run(0.5);
    expect(v.stage()).toBe("landing");
    expect(v.veiled()).toBe(false);
  });
});

describe("with reduced motion, the view only changes behind the veil", () => {
  test.each([["from inside", true], ["from the landing page", false]])("opening a piece %s", (_, inside) => {
    const v = visit({ reducedMotion: true });
    v.run(0.1);
    if (inside) {
      v.send({ type: "ENTER" });
      v.run(1);
    }
    const before = { ...v.walker.eye };
    v.send({ type: "VIEW", slug: "3-0" });
    v.run(0.12);
    expect(v.walker.eye).toEqual(before);
    v.run(0.4);
    expectFacing(v.walker, v.plan, "3-0");
    expect(v.veiled()).toBe(false);
  });
});

describe("looking at a piece", () => {
  test("a direct link starts in front of it", () => {
    const v = visit();
    v.send({ type: "VIEW", slug: "0-4" });
    v.run(FRAME * 2);
    expectFacing(v.walker, v.plan, "0-4");
  });

  test("next walks there through the doors, never through a wall", () => {
    const v = visit();
    v.send({ type: "VIEW", slug: "0-8" });
    v.run(0.5);
    v.trail.length = 0;
    v.send({ type: "VIEW", slug: "1-0" });
    v.run(6);
    v.trail.forEach((p) => expect(canStand(v.plan, p)).toBe(true));
    expectFacing(v.walker, v.plan, "1-0");
    expect(placeAt(v.plan, v.walker.eye)).toBe(1);
  });

  test("turning the phone reframes the piece", () => {
    const v = visit({ screen: WIDE });
    v.send({ type: "VIEW", slug: "0-4" });
    v.run(1);
    const piece = v.plan.hung[4];
    const wide = gap(v.walker.eye, piece.at);
    v.walker.setScreen(TALL);
    v.run(2);
    const tall = gap(v.walker.eye, piece.at);
    expect(tall).not.toBeCloseTo(wide, 1);
    // The frame's own width fits across the narrow screen.
    const across = 2 * tall * Math.tan((v.walker.fov * Math.PI) / 360) * (TALL.width / TALL.height);
    expect(across).toBeGreaterThan(piece.size.width);
    expectFacing(v.walker, v.plan, "0-4");
  });

  test("the image's real shape arriving late reframes it too", () => {
    const v = visit();
    v.send({ type: "VIEW", slug: "0-4" });
    v.run(1);
    const before = gap(v.walker.eye, v.plan.hung[4].at);
    v.walker.setPlan(buildPlan(v.plan.hung.map((h) => h.work), { "0-4": 3 }));
    v.run(2);
    expect(gap(v.walker.eye, v.plan.hung[4].at)).not.toBeCloseTo(before, 1);
  });

  test("a piece is seen square on, raised clear of the controls", () => {
    const v = visit({ screen: TALL });
    v.send({ type: "VIEW", slug: "0-4" });
    v.run(2);
    const piece = v.plan.hung[4];
    const { eye, fov } = v.walker;
    expect(eye.pitch).toBeCloseTo(0);
    const height = (piece.y - 1.65) / (gap(eye, piece.at) * Math.tan((fov * Math.PI) / 360));
    // -1 is the bottom of the screen and 1 the top. The controls cover more of the bottom.
    expect(height + eye.shift).toBeGreaterThan(0.04);
    v.walker.hold("s", true);
    v.run(2);
    expect(v.walker.eye.shift).toBeCloseTo(0, 2);
    expect(v.walker.eye.side).toBeCloseTo(0, 2);
  });

  test("a piece leaning on an easel is seen square on too, and looking down ends with it", () => {
    const v = visit({ plan: buildPlan([...works(0, 9), ...works(1, 7)], {}) });
    const piece = v.plan.hung.find((h) => h.easel)!;
    v.send({ type: "VIEW", slug: piece.work.slug });
    v.run(5);
    const { eye, fov } = v.walker;
    expect(eye.pitch).toBeCloseTo(-EASEL_LEAN, 2);
    const angle = Math.atan2(piece.y - 1.65, gap(eye, piece.at)) - eye.pitch;
    const centre = Math.tan(angle) / Math.tan((fov * Math.PI) / 360) + eye.shift;
    // The controls cover 106 pixels at the bottom and 60 at the top.
    expect(centre).toBeCloseTo((106 - 60) / WIDE.height, 1);
    v.walker.hold("s", true);
    v.run(2);
    expect(v.walker.eye.pitch).toBeCloseTo(0, 2);
  });

  test.each([
    ["wide", WIDE, { right: 400, bottom: 106 }],
    ["tall", TALL, { right: 0, bottom: 379 }],
    ["sideways phone", { width: 844, height: 390 }, { right: 354, bottom: 106 }],
  ])(
    "the controls and the panel never cover a piece on a %s screen",
    (_, screen, clear) => {
      const v = visit({ screen });
      for (const slug of ["0-0", "0-4", "1-0"]) {
        v.send({ type: "VIEW", slug });
        v.run(5);
        const piece = v.plan.hung.find((h) => h.work.slug === slug)!;
        const { eye, fov } = v.walker;
        const pixels = screen.height / (2 * gap(eye, piece.at) * Math.tan((fov * Math.PI) / 360));
        const centre = screen.height / 2 - (piece.y - 1.65) * pixels - (eye.shift * screen.height) / 2;
        const half = (piece.size.height / 2) * pixels;
        expect(centre - half).toBeGreaterThan(60);
        const across = screen.width / 2 - (eye.side * screen.width) / 2;
        const halfAcross = (piece.size.width / 2) * pixels;
        expect(across - halfAcross).toBeGreaterThan(0);
        expect(centre + half).toBeLessThan(screen.height - clear.bottom);
        expect(across + halfAcross).toBeLessThan(screen.width - clear.right);
      }
    },
  );

  test("a piece that isn't hung leaves the visitor in place", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    const before = { ...v.walker.eye };
    v.send({ type: "VIEW", slug: "nope" });
    v.run(1);
    expect(gap(v.walker.eye, before)).toBeLessThan(0.01);
  });
});

describe("walking about", () => {
  let v: ReturnType<typeof visit>;
  beforeEach(() => {
    v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    v.trail.length = 0;
  });

  test("tapping the floor walks there", () => {
    const spot = alongCorridor(12, 1);
    v.walker.walkTo(spot);
    v.run(5);
    expect(gap(v.walker.eye, spot)).toBeLessThan(0.05);
  });

  test("dragging stops a walk at once", () => {
    v.walker.walkTo(alongCorridor(30));
    v.run(1);
    v.walker.drag(40, 0);
    const stopped = { ...v.walker.eye };
    v.run(1);
    expect(gap(v.walker.eye, stopped)).toBeLessThan(0.05);
  });

  test("dragging looks around, but not over your head", () => {
    const { heading } = v.walker.eye;
    v.walker.drag(100, 0);
    v.run(1);
    expect(v.walker.eye.heading).toBeLessThan(heading);
    v.walker.drag(0, 5000);
    v.run(1);
    expect(v.walker.eye.pitch).toBeCloseTo((35 * Math.PI) / 180, 2);
  });

  test("holding forward follows the corridor's curve", () => {
    v.walker.hold("w", true);
    v.run(8);
    v.walker.hold("w", false);
    v.run(0.5);
    expect(gap(v.walker.eye, alongCorridor(20))).toBeLessThan(3);
    const { heading } = alongCorridor(20);
    expect(v.walker.eye.heading).toBeCloseTo(heading, 0);
  });

  test("no key gets a visitor through a wall", () => {
    for (const key of ["w", "d", "s", "a", "d"]) {
      v.walker.hold(key, true);
      v.run(5);
      v.walker.hold(key, false);
    }
    v.trail.forEach((p) => expect(canStand(v.plan, p)).toBe(true));
  });

  test("walking off closes the piece in view", () => {
    v.send({ type: "VIEW", slug: "0-1" });
    v.run(3);
    v.walker.hold("s", true);
    v.run(0.2);
    expect(v.stage()).toBe("inside");
  });

  test("input is ignored while going in", () => {
    const w = visit();
    w.send({ type: "ENTER" });
    w.run(1);
    w.walker.drag(200, 0);
    w.walker.walkTo(alongCorridor(20));
    w.run(2);
    expect(w.stage()).toBe("inside");
    expect(gap(w.walker.eye, alongCorridor(20))).toBeGreaterThan(10);
  });

  test("the map jumps behind a fade", () => {
    v.walker.goTo(3);
    v.run(0.1);
    expect(v.veiled()).toBe(true);
    v.run(0.5);
    expect(v.veiled()).toBe(false);
    expect(placeAt(v.plan, v.walker.eye)).toBe(3);
  });

  test("it reports when nothing is moving, so drawing can stop", () => {
    v.run(1);
    expect(v.walker.update(FRAME)).toBe(false);
    v.walker.drag(50, 0);
    expect(v.walker.update(FRAME)).toBe(true);
  });
});

describe("doorways", () => {
  const facing = (heading: number) => Math.cos(heading);
  const face = (walker: Walker, heading: number) => {
    const perPixel = (walker.fov * Math.PI) / 180 / WIDE.height;
    walker.drag((walker.eye.heading - heading) / perPixel, 0);
  };

  test("walking back out of the entrance asks to leave, once", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    v.walker.hold("s", true);
    v.run(3);
    expect(v.exits()).toBe(1);
  });

  test("walking into the wall beside the entrance does not", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    v.walker.walkTo({ x: 2.7, z: -2.6 });
    v.run(3);
    face(v.walker, 0);
    v.run(1);
    v.walker.hold("s", true);
    v.run(3);
    expect(v.exits()).toBe(0);
  });

  test("leaving while facing the way out never spins the view round", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    face(v.walker, Math.PI);
    v.run(1);
    v.send({ type: "LEAVE" });
    const seen: number[] = [];
    for (let i = 0; i < 120; i++) {
      v.walker.update(FRAME);
      seen.push(facing(v.walker.eye.heading));
    }
    expect(seen.some((c) => c > -0.9 && c < 0.9)).toBe(false);
    expect(v.stage()).toBe("landing");
  });

  test.each([1, 3] as const)("going through the doorway of room %i leads in, and again leads out", (id) => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    v.walker.goTo("rotunda");
    v.run(1);
    const door = v.plan.doorways.find((d) => d.id === id)!;
    v.walker.passThrough(door);
    v.run(5);
    expect(placeAt(v.plan, v.walker.eye)).toBe(id);
    expect(biggestStep(v.trail.slice(-280))).toBeLessThan(0.15);
    v.walker.passThrough(door);
    v.run(5);
    expect(placeAt(v.plan, v.walker.eye)).toBe("rotunda");
  });

  test("the corridor's end leads both ways too", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    const mouth = v.plan.doorways.find((d) => d.id === "corridor")!;
    v.walker.passThrough(mouth);
    v.run(5);
    expect(placeAt(v.plan, v.walker.eye)).toBe("rotunda");
    v.walker.passThrough(mouth);
    v.run(5);
    expect(placeAt(v.plan, v.walker.eye)).toBe(0);
  });

  test("going through the entrance walks out and asks to leave", () => {
    const v = visit();
    v.send({ type: "ENTER" });
    v.run(3);
    v.walker.passThrough(v.plan.doorways.find((d) => d.id === "entrance")!);
    v.run(4);
    expect(v.exits()).toBe(1);
  });

  test("closed rooms have no doorway to go through", () => {
    const { plan } = visit();
    expect(plan.doorways.map((d) => d.id)).toEqual(["entrance", "corridor", 1, 3]);
  });
});
