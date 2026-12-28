# 3D Gallery, Step 1: Walkable Grey Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A landing page that moves without a cut into a full-screen, walkable gallery in plain grey, hung with the real published artworks.

**Architecture:** `/` and `/gallery` share one Next.js layout that holds a single React Three Fiber canvas, so navigating between them never reloads it. Layout, floor plan, routing and stage changes are pure functions under `lib/gallery` with unit tests. The 3D components only draw what those functions return.

**Tech Stack:** Next 16.5, React 19.3, three 0.187.0, @react-three/fiber 9, @react-three/drei 10, zustand 5, vitest 5, Supabase, Tailwind 4, shadcn/ui, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-28-gallery-3d-overhaul-design.md`

**Covers step 1 of the spec's build order only.** The details panel, enquiries, commissions, view counts and live updates are step 2. The Blender building, materials and lighting are step 3. Furniture, frame finishes and effects are step 4. Each gets its own plan after the owner has approved the step before it. `public/gallery-experience.html` stays in the repo until step 5.

## Global Constraints

- pnpm only. Pin `three` and `@types/three` to exactly `0.187.0`.
- Read the relevant guide in `node_modules/next/dist/docs/` before using a Next API (AGENTS.md).
- Units are metres. y is up. The entrance is at the origin and the visitor starts facing -z. Eye height 1.65.
- Corridor: 7 wide, 4.4 high. Sections 7 long, turning 9 degrees right. 3 sections minimum, 7 maximum, full at 13 works.
- Rotunda radius 7. Rooms 12 × 12, 4.4 high, up to 24 works. Doorways 2.4 wide, 3 high.
- Artworks at 1.8 times real size, at most 2.2 wide and 2.4 tall, centred 1.6 above the floor. Shape comes from the image. No size entered means the longest side counts as 60 cm.
- Artwork colours are never altered by lighting or tone mapping.
- No empty frames. A room with no works is closed, except on a developer's machine.
- Pages other than `/` and `/gallery` must not download the 3D code.
- Site copy is sentence case, with no invented content. Touch targets are at least 44 px.
- Never write to the live database.

## Review Focus

1. A `#piece=` link with broken encoding or an unknown name: starts at the entrance with a message, never crashes (Task 8).
2. Enter, Back, Enter pressed quickly: always settles on the state the address shows (Task 4).
3. Tapping floor seen through a doorway into a closed room, or beyond a wall: the visitor stops at the boundary (Task 3).
4. An artwork whose image is missing or fails: its frame and placard still hang, and Next still reaches it (Tasks 2 and 5).
5. Rotating the phone while viewing a piece: the piece is reframed to fit (Task 6).

## Files

| File | Responsibility |
|---|---|
| `app/(site)/layout.tsx` | Header, main and footer for ordinary pages |
| `app/(space)/layout.tsx` | Loads works, holds the one 3D view |
| `app/(space)/page.tsx`, `app/(space)/gallery/page.tsx` | Landing content; full-screen controls |
| `lib/gallery/types.ts` | Shared types |
| `lib/gallery/layout.ts` | Sizes, wall spacing, order, open rooms |
| `lib/gallery/plan.ts` | Where the corridor, rotunda and rooms are; walking limits and routes |
| `lib/gallery/works.ts` | Reads and tidies published works |
| `lib/gallery/preview-rooms.ts` | Development-only copies |
| `lib/gallery/stage.ts`, `lib/gallery/store.ts` | Visitor stage and shared state |
| `components/gallery/gallery-shell.tsx` | Lazy-loads the canvas, positions it, follows the address |
| `components/gallery/gallery-canvas.tsx` | Canvas setup |
| `components/gallery/scene/{building,artworks,visitor}.tsx` | Grey building; hung works; camera and input |
| `components/gallery/gallery-controls.tsx` | Exit, Map, Previous, Next, hint, messages |
| `components/gallery/landing.tsx` | Landing sections |

---

### Task 1: Split the site layout

**Files:**
- Create: `app/(site)/layout.tsx`, `app/(space)/layout.tsx`
- Modify: `app/layout.tsx`, `package.json`
- Move with `git mv`: `admin artists artwork discover privacy sign-in studio terms` into `app/(site)/`; `page.tsx` and `gallery/` into `app/(space)/`. Leave `auth`, `health`, `manifest.ts` and the shared buttons in `app/`.

**Interfaces:**
- Produces: `(site)` pages get `SiteHeader`, `<main className="flex-1">`, `SiteFooter`. `(space)` pages get children only. Root keeps fonts, `PwaRegister`, `Toaster`.

- [ ] **Step 1:** Create branch `gallery-3d-rebuild` from the current branch.
- [ ] **Step 2:** Move the folders and split the layouts. For this task only, `(space)/layout.tsx` renders the same header, main and footer, so nothing looks different yet.
- [ ] **Step 3:** Add the test runner: `pnpm add -D vitest`, script `"test": "vitest run"`, and a `vitest.config.ts` with the `@` alias pointing at the repo root.
- [ ] **Step 4:** Run `pnpm exec tsc --noEmit && pnpm build`. Expected: both succeed and the route list still shows `/`, `/gallery`, `/discover`, `/artists`, `/artists/[id]`, `/artwork/[slug]`, `/sign-in`, `/studio`, `/admin`, `/terms`, `/privacy`, `/health`, `/auth/callback`.
- [ ] **Step 5:** Commit: `Split site and gallery layouts`.

---

### Task 2: Hanging rules

**Files:**
- Create: `lib/gallery/types.ts`, `lib/gallery/layout.ts`
- Test: `lib/gallery/layout.test.ts`

**Interfaces:**
- Produces:

```ts
// types.ts
export type RoomId = 0 | 1 | 2 | 3; // 0 is the corridor
export type GalleryWork = {
  id: string; slug: string; title: string; artistName: string;
  category: string | null; medium: string | null;
  widthCm: number | null; heightCm: number | null;
  status: string; room: RoomId; slot: number | null;
  imagePath: string | null; isCopy: boolean;
};
export type Size = { width: number; height: number };
export type Wall = "back" | "right" | "frontRight" | "frontLeft" | "left";

// layout.ts
export function sectionsFor(count: number): number;
export function sizeOnWall(work: Pick<GalleryWork, "widthCm" | "heightCm">, aspect: number | null): Size;
export function corridorSpots(count: number): { s: number; side: -1 | 1 }[]; // s = metres along, side 1 = right
export function roomSpots(sizes: Size[]): { wall: Wall; x: number; scale: number }[]; // x from wall centre, visitor facing the wall
export function inOrder(works: GalleryWork[]): GalleryWork[];
export function isRoomOpen(count: number): boolean;
```

- [ ] **Step 1: Write the failing tests**

```ts
test.each([[0,3],[1,3],[6,3],[7,4],[8,4],[9,5],[10,5],[11,6],[12,6],[13,7],[14,7],[20,7]])(
  "%i works need %i sections", (n, k) => expect(sectionsFor(n)).toBe(k));

test("real size is multiplied by 1.8", () =>
  expect(sizeOnWall({ widthCm: 30, heightCm: 40 }, 0.75)).toEqual({ width: closeTo(0.54), height: closeTo(0.72) }));
test("shape follows the image, not the entered size", () => {
  const s = sizeOnWall({ widthCm: 30, heightCm: 40 }, 4 / 3);
  expect(s.width / s.height).toBeCloseTo(4 / 3); expect(s.width).toBeCloseTo(0.72);
});
test("no entered size counts as 60 cm", () =>
  expect(sizeOnWall({ widthCm: null, heightCm: null }, 0.5).height).toBeCloseTo(1.08));
test("large works are capped without changing shape", () => {
  const s = sizeOnWall({ widthCm: 400, heightCm: 200 }, 2);
  expect(s.width).toBeCloseTo(2.2); expect(s.height).toBeCloseTo(1.1);
});
test.each([null, 0, NaN, Infinity])("a missing image (%s) still gets a usable size", (a) => {
  const s = sizeOnWall({ widthCm: null, heightCm: null }, a);
  expect(s.width).toBeCloseTo(0.81); expect(s.height).toBeCloseTo(1.08); // 3:4
});

test.each([1, 5, 6, 9, 13, 14])("corridor holds %i works, alternating and in bounds", (n) => {
  const spots = corridorSpots(n), length = sectionsFor(n) * 7;
  expect(spots).toHaveLength(n);
  spots.forEach((p, i) => {
    expect(p.side).toBe(i % 2 ? 1 : -1);
    expect(p.s).toBeCloseTo((length * (i + 0.5)) / n);
  });
});

test("one work hangs opposite the door", () =>
  expect(roomSpots([{ width: 1, height: 1 }])).toEqual([{ wall: "back", x: closeTo(0), scale: 1 }]));
test.each([1, 4, 9, 16, 18, 24])("%i works fit a room without overlapping", (n) => {
  const sizes = Array.from({ length: n }, () => ({ width: 2.2, height: 1 }));
  const spots = roomSpots(sizes);
  expect(spots).toHaveLength(n);
  for (const wall of ["back", "right", "frontRight", "frontLeft", "left"] as const) {
    const usable = wall.startsWith("front") ? 4.4 : 11.2;
    const on = spots.map((s, i) => ({ ...s, w: sizes[i].width * s.scale })).filter((s) => s.wall === wall);
    expect(new Set(on.map((s) => s.scale)).size).toBeLessThanOrEqual(1);
    on.sort((a, b) => a.x - b.x).forEach((s, i) => {
      expect(Math.abs(s.x) + s.w / 2).toBeLessThanOrEqual(usable / 2 + 1e-6);
      if (i) expect(s.x - on[i - 1].x).toBeGreaterThanOrEqual((s.w + on[i - 1].w) / 2 + 0.3 - 1e-6);
    });
  }
});

test("order is by slot, with unplaced works last and ties stable", () =>
  expect(inOrder([w("c", null), w("b", 4), w("a", 0), w("d", 4)]).map((x) => x.id)).toEqual(["a", "b", "d", "c"]));
test("rooms open only with work in them", () => {
  expect(isRoomOpen(0)).toBe(false); expect(isRoomOpen(1)).toBe(true);
});
```

(`closeTo` is `expect.closeTo(value, 3)`; `w(id, slot)` builds a minimal work.)

- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. For rooms, deal counts out in the order back, right, left until each has 6, then frontRight and frontLeft up to 3 each. Hand works out clockwise: back, right, frontRight, frontLeft, left. On each wall, `scale = min(1, (usable - 0.3 * (n + 1)) / total width)`, and the space left over is split into `n + 1` equal gaps.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `Add gallery hanging rules`.

---

### Task 3: Floor plan, limits and routes

**Files:**
- Create: `lib/gallery/plan.ts`
- Test: `lib/gallery/plan.test.ts`

**Interfaces:**
- Consumes: `sectionsFor`, `corridorSpots`, `roomSpots`, `sizeOnWall`, `inOrder`, `isRoomOpen`, types from Task 2.
- Produces:

```ts
export type Point = { x: number; z: number };
export type Pose = Point & { heading: number }; // radians clockwise from -z
export type Hung = { work: GalleryWork; size: Size; at: Point; y: number; facing: number; stand: Point }; // facing = direction the artwork looks
export type Plan = {
  sections: number; length: number; end: Pose; rotunda: Pose;
  rooms: { id: 1 | 2 | 3; open: boolean; centre: Pose; door: Point }[]; // heading points away from the rotunda
  hung: Hung[]; // visiting order: corridor, then open rooms I, II, III
};
export function alongCorridor(s: number, offset?: number): Pose; // offset is metres to the right
export function buildPlan(works: GalleryWork[], aspects: Record<string, number>): Plan;
export function canStand(plan: Plan, p: Point): boolean;
export function nearestStand(plan: Plan, p: Point): Point;
export function route(plan: Plan, from: Point, to: Point): Point[]; // every leg stays inside the walls
```

Geometry the tests don't fix:

- Arc radius `R = 7 / (π / 20)`; with `t = s / R`, the point is `(R(1 - cos t), -R sin t)`, heading `t`, right-hand direction `(cos t, sin t)`.
- The rotunda centre is `sqrt(49 - 3.5²)` past the corridor end along its heading, with the same heading.
- Room I is to the right (+90°), Room II to the left (-90°), Room III straight ahead. Room centres are 14.5 from the rotunda centre, joined by a passage 2.4 wide.
- Walking limits: 0.6 from walls, 0.4 inside doorways, 1.6 from the rotunda centre (the plinth goes there later). Corridor starts at `s = 0.6`.
- `stand` is `max(1.6, 1.3 * the larger side)` in front of the work, passed through `nearestStand`.
- Routes follow the corridor centre line every 3.5 m, circle the rotunda at radius 3.2 in steps of 45° or less by the shorter way, and pass through doorway centres.

- [ ] **Step 1: Write the failing tests**

```ts
test("the corridor end for 3, 5 and 7 sections", () => {
  expect(alongCorridor(21)).toMatchObject({ x: closeTo(4.857), z: closeTo(-20.231) });
  expect(alongCorridor(35)).toMatchObject({ x: closeTo(13.052), z: closeTo(-31.511) });
  expect(alongCorridor(49)).toMatchObject({ x: closeTo(24.332), z: closeTo(-39.706) });
});
test("the rotunda follows the corridor", () =>
  expect(buildPlan(corridor(9), {}).rotunda).toMatchObject({ x: closeTo(17.339), z: closeTo(-35.798) }));
test.each([0, 1, 6, 13, 14])("nothing overlaps with %i corridor works", (n) => {
  // sample each open room's four corners: none is within 3.5 of the corridor line or inside another room
});
test("closed rooms keep visitors and works out", () => {
  const plan = buildPlan(corridor(9), {});
  for (const room of plan.rooms) {
    expect(room.open).toBe(false);
    expect(canStand(plan, room.centre)).toBe(false);
    expect(distance(nearestStand(plan, room.centre), room.door)).toBeLessThan(1);
  }
});
test("points beyond a wall come back inside", () => {
  const plan = buildPlan(corridor(9), {});
  for (const p of [alongCorridor(10, 9), alongCorridor(20, -30), { x: 0, z: 50 }])
    expect(canStand(plan, nearestStand(plan, p))).toBe(true);
});
test("every work can be reached without crossing a wall", () => {
  const plan = buildPlan([...corridor(13), ...room(1, 4), ...room(2, 9), ...room(3, 24)], {});
  expect(plan.hung).toHaveLength(50);
  let from: Point = alongCorridor(0.6);
  for (const h of plan.hung) {
    expect(canStand(plan, h.stand)).toBe(true);
    const path = [from, ...route(plan, from, h.stand)];
    expect(path.at(-1)).toEqual(h.stand);
    samplesEvery(0.1, path).forEach((p) => expect(canStand(plan, p)).toBe(true));
    from = h.stand;
  }
});
test("artworks face into the space", () => {
  const plan = buildPlan([...corridor(9), ...room(1, 5)], {});
  plan.hung.forEach((h) => expect(canStand(plan, step(h.at, h.facing, 1.2))).toBe(true));
});
```

(`corridor(n)`, `room(id, n)`, `distance`, `step` and `samplesEvery` are small helpers in the test file. Write out the overlap test's sampling as its comment says.)

- [ ] **Step 2:** Run `pnpm test plan`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `plan.ts`.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `Add gallery floor plan and walking routes`.

---

### Task 4: Works, development rooms and visitor stage

**Files:**
- Create: `lib/gallery/works.ts`, `lib/gallery/preview-rooms.ts`, `lib/gallery/stage.ts`, `lib/gallery/store.ts`
- Modify: `next.config.ts`
- Test: `lib/gallery/works.test.ts`, `lib/gallery/preview-rooms.test.ts`, `lib/gallery/stage.test.ts`

**Interfaces:**
- Produces:

```ts
// works.ts
export function toWork(row: Record<string, unknown>, names: Record<string, string>): GalleryWork;
export async function loadWorks(db: SupabaseClient): Promise<{ works: GalleryWork[]; failed: boolean }>;
export function imageUrl(path: string, width: 1080 | 2048): string; // "/_next/image?url=…&w=…&q=75"
// preview-rooms.ts
export function withPreviewRooms(works: GalleryWork[], env: string | undefined): GalleryWork[];
// stage.ts
export type Stage = "landing" | "entering" | "inside" | "viewing" | "leaving";
export type StageState = { stage: Stage; slug: string | null };
export type StageEvent = { type: "ENTER" | "ARRIVED" | "CLOSE" | "LEAVE" | "LEFT" } | { type: "VIEW"; slug: string };
export function nextStage(state: StageState, event: StageEvent): StageState; // same object when nothing changes
export function pieceFromHash(hash: string): string | null;
// store.ts
export const useGallery: UseBoundStore<StoreApi<StageState & {
  ready: boolean; aspects: Record<string, number>; place: string; landingScroll: number;
  send(event: StageEvent): void; setReady(ready: boolean): void;
  setAspect(id: string, aspect: number): void; setPlace(place: string): void; setLandingScroll(y: number): void;
}>>;
```

- [ ] **Step 1: Write the failing tests**

```ts
// works
test("artist name falls back in order", () => {
  expect(toWork({ ...row, artist_credit: "Credit" }, { p1: "Profile" }).artistName).toBe("Credit");
  expect(toWork({ ...row, artist_credit: null, credited_profile_id: "p1" }, { p1: "Profile" }).artistName).toBe("Profile");
  expect(toWork({ ...row, artist_credit: null, credited_profile_id: null }, {}).artistName).toBe("Basotho artist");
});
test("bad sizes and rooms are made safe", () => {
  expect(toWork({ ...row, width_cm: "0", height_cm: null, room: 9 }, {})).toMatchObject({ widthCm: null, heightCm: null, room: 0 });
});

// preview rooms
test("development fills empty rooms with 4, 9 and 16 copies", () => {
  const all = withPreviewRooms(nineCorridorWorks, "development");
  expect([1, 2, 3].map((r) => all.filter((x) => x.room === r).length)).toEqual([4, 9, 16]);
  expect(all.filter((x) => x.isCopy)).toHaveLength(29);
  expect(new Set(all.map((x) => x.id)).size).toBe(38);
  expect(all.find((x) => x.room === 1)?.category).toBe("Drawing");
});
test("a room with real work is left alone", () =>
  expect(withPreviewRooms([...nineCorridorWorks, inRoom(2)], "development").filter((x) => x.room === 2)).toHaveLength(1));
test.each(["production", "test", undefined])("never in %s", (env) =>
  expect(withPreviewRooms(nineCorridorWorks, env)).toEqual(nineCorridorWorks));
test("nothing published means nothing to copy", () => expect(withPreviewRooms([], "development")).toEqual([]));

// stage
test("the normal visit", () => expect(run("ENTER", "ARRIVED", view("a"), view("b"), "CLOSE", "LEAVE", "LEFT")).toEqual(
  ["entering", "inside", "viewing", "viewing", "inside", "leaving", "landing"]));
test("a direct link skips the walk", () => expect(run(view("a"))).toEqual(["viewing"]));
test("changing your mind reverses", () =>
  expect(run("ENTER", "LEAVE", "ENTER", "ARRIVED")).toEqual(["entering", "leaving", "entering", "inside"]));
test("late or repeated events change nothing", () => {
  const leaving = { stage: "leaving", slug: null } as const;
  expect(nextStage(leaving, { type: "ARRIVED" })).toBe(leaving);
  const entering = { stage: "entering", slug: null } as const;
  expect(nextStage(entering, { type: "ENTER" })).toBe(entering);
  expect(nextStage(entering, { type: "LEFT" })).toBe(entering);
});
test.each([["#piece=milk-n-honey", "milk-n-honey"], ["#piece=a%20b", "a b"], ["#piece=%E0%A4%A", null], ["#piece=", null], ["", null], ["#other", null]])(
  "hash %s", (hash, slug) => expect(pieceFromHash(hash)).toBe(slug));
```

- [ ] **Step 2:** Run `pnpm test`. Expected: the three new files FAIL.
- [ ] **Step 3:** Implement. `loadWorks` selects `id,slug,title,artist_credit,credited_profile_id,category,medium,width_cm,height_cm,status,room,slot,image_path` where `published` is true, then names from approved `profiles`. Pass `process.env.NODE_ENV` as `env`; Next sets it to `production` for live and preview builds.
- [ ] **Step 4:** In `next.config.ts`, allow the image optimiser to read `/storage/v1/object/public/artworks/**` from the host in `NEXT_PUBLIC_SUPABASE_URL` and nothing else. Build must still succeed when that variable is missing.
- [ ] **Step 5:** Run `pnpm test && pnpm exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 6:** Commit: `Add gallery data, preview rooms and visitor stage`.

---

### Task 5: The grey building with real artworks

**Files:**
- Create: `components/gallery/gallery-shell.tsx`, `components/gallery/gallery-canvas.tsx`, `components/gallery/scene/building.tsx`, `components/gallery/scene/artworks.tsx`
- Modify: `app/(space)/layout.tsx`, `app/(space)/gallery/page.tsx`, `package.json`
- Delete: `app/(space)/gallery/gallery-frame.tsx`

**Interfaces:**
- Consumes: `buildPlan`, `Plan`, `Hung`, `useGallery`, `loadWorks`, `withPreviewRooms`, `imageUrl`.
- Produces: `<GalleryShell works failed>{children}</GalleryShell>`; `<Building plan />`; `<Artworks plan onPick={(slug: string) => void} />`. Floor meshes carry `userData.floor = true`.

- [ ] **Step 1:** `pnpm add three@0.187.0 @react-three/fiber @react-three/drei zustand` and `pnpm add -D @types/three@0.187.0`.
- [ ] **Step 2:** The layout loads works on the server, applies `withPreviewRooms`, and renders the shell. The shell loads the canvas with `next/dynamic` and `ssr: false`, after the page is idle on `/` and at once on `/gallery`. The plan's section count and room list are fixed when a visit starts; `aspects` may still change it.
- [ ] **Step 3:** `Building` draws from the plan: curved floor, walls and vault per section, rotunda with a shallow dome, rooms, passages and doorways. Three greys only (floor `#b9b4aa`, walls `#e6e2da`, trim `#8d877c`). Closed rooms show a shut door. Doorway plaques read "Room I", or "Room I, opening soon" when closed. A plain plinth stands in the rotunda. One sky light and one directional light, no shadows.
- [ ] **Step 4:** `Artworks` draws each `Hung`: a plain dark frame 4 cm wide, the image on `meshBasicMaterial` with `toneMapped={false}` and `SRGBColorSpace`, and a placard with title, artist, medium and real size when known. Report the loaded image's shape through `setAspect`. Load images nearest the visitor first, six at a time. While loading or after a failure, show the frame with a plain mat.
- [ ] **Step 5:** Place the camera at `alongCorridor(0.6)`, 1.65 high, looking down the corridor, with a 60° vertical view on wide screens and 75° on tall ones.
- [ ] **Step 6:** Run `pnpm test && pnpm exec tsc --noEmit && pnpm build`. Expected: all succeed. Then confirm that `/discover` doesn't request any script containing `WebGLRenderer`, by searching the scripts its HTML references.
- [ ] **Step 7:** Look at `/gallery` in the browser: the corridor curves right, 9 works alternate sides, nothing is stretched, and one artwork's colours match its `/artwork/<slug>` page.
- [ ] **Step 8:** Commit: `Draw the grey gallery with published works`.

---

### Task 6: Walking and looking at pieces

**Files:**
- Create: `components/gallery/scene/visitor.tsx`, `lib/gallery/motion.ts`
- Test: `lib/gallery/motion.test.ts`

**Interfaces:**
- Consumes: `route`, `nearestStand`, `canStand`, `Hung`, `useGallery`.
- Produces:

```ts
// motion.ts
export function travelSeconds(metres: number): number;
export function viewDistance(size: Size, fovDegrees: number, screenAspect: number, freeWidth: number, freeHeight: number): number; // free* are the 0–1 share of the screen not covered
export function turn(from: number, to: number): number; // shortest signed angle
export function neighbour(hung: Hung[], slug: string | null, from: Point, step: 1 | -1): Hung | null;
export function shouldWalk(event: KeyboardEvent): boolean;
// visitor.tsx
export function Visitor(props: { plan: Plan }): null; // the only thing that moves the camera
```

- [ ] **Step 1: Write the failing tests**

```ts
test.each([[1, 0.9], [8, 2], [16, 4], [60, 4]])("%i m takes %f s", (m, s) => expect(travelSeconds(m)).toBeCloseTo(s));
test("a piece fits wide and tall screens", () => {
  const size = { width: 2, height: 1 };
  expect(viewDistance(size, 60, 0.46, 1, 0.55)).toBeGreaterThan(viewDistance(size, 60, 1.8, 0.7, 1));
});
test("turning takes the short way", () => {
  expect(turn(3, -3)).toBeCloseTo(2 * Math.PI - 6); expect(turn(0, 1)).toBeCloseTo(1);
});
test("next and previous go round", () => {
  expect(neighbour(hung, "c", origin, 1)?.work.slug).toBe("a");
  expect(neighbour(hung, "a", origin, -1)?.work.slug).toBe("c");
});
test("next from nowhere is the nearest piece", () => expect(neighbour(hung, null, besideB, 1)?.work.slug).toBe("b"));
test("an empty gallery has no next", () => expect(neighbour([], null, origin, 1)).toBeNull());
test("keys are ignored while typing or with shortcuts", () => {
  expect(shouldWalk(key("w"))).toBe(true);
  expect(shouldWalk(key("w", { target: input }))).toBe(false);
  expect(shouldWalk(key("w", { ctrlKey: true }))).toBe(false);
});
```

- [ ] **Step 2:** Run `pnpm test motion`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `motion.ts`. Travel is 4 m a second, clamped to 0.9–4 seconds. `viewDistance` leaves a 15% margin around the piece. Copies share a slug, so `neighbour` identifies the current piece by slug plus the nearest position.
- [ ] **Step 4:** Implement `Visitor`. Drag looks around (up and down limited to 35°). Tapping or clicking under 6 px of movement picks an artwork, or walks to the floor point through `nearestStand` and `route`. Scroll and WASD or arrow keys walk at 2.4 m a second, stopped by `canStand` and sliding along walls. Any input cancels automatic travel at once. While viewing, recompute the camera with `viewDistance` whenever the screen size or the piece's shape changes. Update `place` when the visitor changes space.
- [ ] **Step 5:** Run `pnpm test && pnpm exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 6:** In the browser at 1280 × 800 and 390 × 844: walk from the entrance into each room and back, try to walk through every wall, click a piece, then turn the screen while viewing it.
- [ ] **Step 7:** Commit: `Add walking and artwork viewing`.

---

### Task 7: Landing page and the way in and out

**Files:**
- Create: `components/gallery/landing.tsx`
- Modify: `app/(space)/page.tsx`, `components/gallery/gallery-shell.tsx`, `components/gallery/scene/visitor.tsx`, `components/site/nav-links.tsx`
- Test: `components/site/nav-links.test.ts`

**Interfaces:**
- Consumes: `useGallery`, `ArtworkCard`, `SiteHeader`, `SiteFooter`, `contact`.
- Produces: `<EnterGalleryButton />`; the landing hero is `100svh` with the canvas behind it.

- [ ] **Step 1:** Write the failing test: `isActive("/", "/gallery")` is `false`, `isActive("/gallery", "/gallery")` is `true`. Then update `isActive`.
- [ ] **Step 2:** Build the landing page. Fixed copy: heading "Walk into the work"; text "Original work by Basotho artists across many forms, materials and traditions."; button "Enter the gallery"; link "Browse the collection" to `/discover`. Sections: "On the walls now" (four newest works as `ArtworkCard`), "The artists" (approved artists, linked), "Commission a piece" with the text "Have something in mind? Tell us about it and we'll help you find the right artist." and a WhatsApp and email link until the form arrives in step 2. Hide a section that has nothing to show. The page reads fully with JavaScript turned off.
- [ ] **Step 3:** Connect the address and the stage. The pathname is the authority: `/gallery` sends `ENTER`, `/` sends `LEAVE`. The Enter button also sends `ENTER` at once, fades the landing content over 250 ms, then navigates. The canvas is behind the hero on `/` and fixed full-screen on `/gallery`, where the page can't scroll.
- [ ] **Step 4:** Move the camera. Landing: 6 m outside the doorway, looking in. Entering: 2.5 s to the corridor start, then `ARRIVED`. Leaving: 0.4 s soft fade to the doorway unless still in the entrance, then back out, 1.8 s in all, then `LEFT`. Reversing starts from the current camera position. With reduced motion, both are 0.3 s fades.
- [ ] **Step 5:** Restore the landing page's scroll position on return. Exit uses `router.back()` when the visitor came from the landing page and `router.push("/")` otherwise.
- [ ] **Step 6:** If Enter is pressed before the scene is ready, keep the entrance background full-screen with a thin progress bar and start the walk when ready.
- [ ] **Step 7:** Draw the canvas only when needed: continuously inside the gallery, on change on the landing page, and not at all when the hero is off screen or the tab is hidden.
- [ ] **Step 8:** Run `pnpm test && pnpm exec tsc --noEmit && pnpm build`. Then in the browser: enter, leave by button, Esc and Back, press Enter then Back at once, open `/gallery` directly, and repeat with reduced motion.
- [ ] **Step 9:** Commit: `Add landing page and gallery transition`.

---

### Task 8: Controls, links to a piece, and fallbacks

**Files:**
- Create: `components/gallery/gallery-controls.tsx`, `components/gallery/gallery-message.tsx`
- Modify: `app/(space)/gallery/page.tsx`, `components/gallery/gallery-shell.tsx`

**Interfaces:**
- Consumes: `neighbour`, `pieceFromHash`, `useGallery`, `Plan`.
- Produces: `<GalleryControls plan onGo={(place: 0 | 1 | 2 | 3 | "rotunda") => void} />`; `<GalleryMessage kind="unsupported" | "failed" | "worksFailed" | "empty" | "missingPiece" onRetry? />`.

- [ ] **Step 1:** Build the controls in the site's paper style: "Exit gallery" top left, "Map" top right (corridor, rotunda and open rooms, moving there with a short fade), and at the bottom Previous, the current place or piece name, and Next. `[` and `]` also go to the previous and next piece. The name is an `aria-live="polite"` region. Respect safe-area insets.
- [ ] **Step 2:** Show the hint "Drag to look, tap the floor to walk" until the first move, once per browser.
- [ ] **Step 3:** Keep the address in step: opening a piece adds one history entry with `#piece=<slug>`, moving to another replaces it, and Close, Esc or Back removes it. Opening a link with a hash starts at that piece.
- [ ] **Step 4:** While viewing, show title, artist and a "Full details" link to `/artwork/<slug>`. The complete panel is step 2.
- [ ] **Step 5:** Add the messages, each with "Browse the collection":
  - unsupported: "This device can't show the 3D gallery."
  - failed: "The gallery didn't load." with "Try again"
  - worksFailed: "The artworks didn't load." with "Try again", building still open
  - empty: "No work is on the walls yet."
  - missingPiece: "That piece isn't on the walls any more."
- [ ] **Step 6:** If the graphics context is lost, try to restore it once, then show `failed`.
- [ ] **Step 7:** Run `pnpm test && pnpm exec tsc --noEmit && pnpm lint && pnpm build`. Expected: tests, types and build pass, and lint reports nothing in new files.
- [ ] **Step 8:** In the browser, at both screen sizes: reach every work with Next alone and by keyboard alone; open `/gallery#piece=milk-n-honey-my50pa84`, `/gallery#piece=nope` and `/gallery#piece=%E0%A4%A`; block the artwork images; turn WebGL off.
- [ ] **Step 9:** Commit: `Add gallery controls, piece links and fallbacks`.

---

### Task 9: Owner walkthrough

- [ ] **Step 1:** With temporary test data in the unit tests or a local-only override, never the database, look at the corridor with 0, 1, 5, 6, 7, 12, 13 and 14 works.
- [ ] **Step 2:** Record frames a second on this laptop at 1080p in the corridor, rotunda and Room III. Target 30 or more.
- [ ] **Step 3:** Give the owner the local link and ask about: corridor length, artwork size, walking speed, the way in and out, and the room layout. Record their decisions in the spec before planning step 2.
