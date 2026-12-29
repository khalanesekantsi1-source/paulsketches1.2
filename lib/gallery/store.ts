import { create } from "zustand";
import type { Lesson } from "./guide";
import type { Closed } from "./motion";
import type { Doorway, Place, Point } from "./plan";
import type { Landmarks } from "./quad";
import { nextStage, type StageEvent, type StageState } from "./stage";

/** Something the page asks the visitor to do. */
export type WalkRequest = { walkTo: Point } | { goTo: Place } | { through: Doorway };

/** What has to arrive before the gallery is shown, besides the building itself. */
export type Part = "furniture" | "people" | "art";

type GalleryState = StageState & {
  parts: Record<Part, boolean>;
  /** How much has arrived, 0 to 1. */
  progress: number;
  /** Everything has arrived and been drawn once. */
  ready: boolean;
  /** The loading screen has gone. */
  revealed: boolean;
  /** The visitor chose not to wait, so the gallery goes on loading in its place on the landing page. */
  resting: boolean;
  /** The entrance doors are open wide enough to walk through. */
  doorsOpen: boolean;
  /** The visitor has walked out through the entrance. */
  walkedOut: boolean;
  /** The visitor wants music. */
  sound: boolean;
  /** Music is playing. */
  music: boolean;
  /** The graphics stopped working and could not be brought back. */
  broken: boolean;
  /** The address named a piece that isn't hung. */
  missingPiece: boolean;
  /** A plain cover fades over the view, hiding a jump. */
  veiled: boolean;
  /** Width over height of images that have loaded, by work id. */
  aspects: Record<string, number>;
  place: Place;
  here: Point;
  closed: Closed | null;
  /** The visitor wants to be shown how to get around. */
  guide: boolean;
  /** What they have done by themselves since the guide opened. */
  learned: Lesson[];
  /** Where the entrance and the drawing beside it are on the screen, seen from the landing page. */
  landmarks: Landmarks | null;
  /** The drawing is on the wall, rather than on its way there from the loading screen. */
  muralUp: boolean;
  request: WalkRequest | null;
  landingScroll: number;
  send(event: StageEvent): void;
  ask(request: WalkRequest): void;
  setArrived(part: Part): void;
  setProgress(progress: number): void;
  setReady(ready: boolean): void;
  setRevealed(revealed: boolean): void;
  rest(): void;
  stopResting(): void;
  setDoorsOpen(doorsOpen: boolean): void;
  setWalkedOut(walkedOut: boolean): void;
  setSound(sound: boolean): void;
  setMusic(music: boolean): void;
  setBroken(): void;
  setMissingPiece(missingPiece: boolean): void;
  setVeiled(veiled: boolean): void;
  setAspect(id: string, aspect: number): void;
  setWhereabouts(place: Place, here: Point): void;
  setGuide(guide: boolean): void;
  learn(lesson: Lesson): void;
  setLandmarks(landmarks: Landmarks | null): void;
  setMuralUp(muralUp: boolean): void;
  setLandingScroll(y: number): void;
};

export const useGallery = create<GalleryState>()((set) => ({
  stage: "landing",
  slug: null,
  parts: { furniture: false, people: false, art: false },
  progress: 0,
  ready: false,
  revealed: false,
  resting: false,
  doorsOpen: false,
  walkedOut: false,
  sound: true,
  music: false,
  broken: false,
  missingPiece: false,
  veiled: false,
  aspects: {},
  place: 0,
  here: { x: 0, z: 0 },
  closed: null,
  guide: false,
  learned: [],
  landmarks: null,
  muralUp: false,
  request: null,
  landingScroll: 0,
  send: (event) =>
    set((state) => {
      const next = nextStage(state, event);
      if (next === state) return state;
      if (next.stage !== "inside") return { ...next, closed: null, resting: state.resting && next.stage === "landing" };
      return state.slug ? { ...next, closed: { slug: state.slug, at: state.here } } : next;
    }),
  ask: (request) => set({ request }),
  setArrived: (part) => set((state) => (state.parts[part] ? state : { parts: { ...state.parts, [part]: true } })),
  // More is asked for as files name others, so the share that has arrived can drop. What is shown never does.
  setProgress: (progress) => set((state) => (progress > state.progress ? { progress } : state)),
  setReady: (ready) => set(ready ? { ready } : { ready, progress: 0, parts: { furniture: false, people: false, art: false } }),
  setRevealed: (revealed) => set({ revealed }),
  rest: () => set({ revealed: true, resting: true }),
  stopResting: () => set((state) => (state.resting ? { resting: false } : state)),
  setDoorsOpen: (doorsOpen) => set({ doorsOpen }),
  setWalkedOut: (walkedOut) => set({ walkedOut }),
  setSound: (sound) => set({ sound }),
  setMusic: (music) => set({ music }),
  setBroken: () => set({ broken: true, ready: false, resting: false }),
  setMissingPiece: (missingPiece) => set({ missingPiece }),
  setVeiled: (veiled) => set({ veiled }),
  setAspect: (id, aspect) =>
    set((state) => (state.aspects[id] === aspect ? state : { aspects: { ...state.aspects, [id]: aspect } })),
  setWhereabouts: (place, here) => set({ place, here }),
  setGuide: (guide) => set(guide ? { guide, learned: [] } : { guide }),
  learn: (lesson) => set((state) => (state.learned.includes(lesson) ? state : { learned: [...state.learned, lesson] })),
  setLandmarks: (landmarks) => set({ landmarks }),
  setMuralUp: (muralUp) => set({ muralUp }),
  setLandingScroll: (landingScroll) => set({ landingScroll }),
}));
