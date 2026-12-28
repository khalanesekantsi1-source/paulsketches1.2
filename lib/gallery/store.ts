import { create } from "zustand";
import type { Closed } from "./motion";
import type { Place, Point } from "./plan";
import { nextStage, type StageEvent, type StageState } from "./stage";

/** Something the page asks the visitor to do. */
export type WalkRequest = { walkTo: Point } | { goTo: Place };

type GalleryState = StageState & {
  /** The scene has drawn its first frames. */
  ready: boolean;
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
  /** The visitor has looked or walked around by themselves. */
  hasMoved: boolean;
  request: WalkRequest | null;
  landingScroll: number;
  send(event: StageEvent): void;
  ask(request: WalkRequest): void;
  setReady(ready: boolean): void;
  setBroken(): void;
  setMissingPiece(missingPiece: boolean): void;
  setVeiled(veiled: boolean): void;
  setAspect(id: string, aspect: number): void;
  setWhereabouts(place: Place, here: Point): void;
  setHasMoved(): void;
  setLandingScroll(y: number): void;
};

export const useGallery = create<GalleryState>()((set) => ({
  stage: "landing",
  slug: null,
  ready: false,
  broken: false,
  missingPiece: false,
  veiled: false,
  aspects: {},
  place: 0,
  here: { x: 0, z: 0 },
  closed: null,
  hasMoved: false,
  request: null,
  landingScroll: 0,
  send: (event) =>
    set((state) => {
      const next = nextStage(state, event);
      if (next === state) return state;
      if (next.stage !== "inside") return { ...next, closed: null };
      return state.slug ? { ...next, closed: { slug: state.slug, at: state.here } } : next;
    }),
  ask: (request) => set({ request }),
  setReady: (ready) => set({ ready }),
  setBroken: () => set({ broken: true, ready: false }),
  setMissingPiece: (missingPiece) => set({ missingPiece }),
  setVeiled: (veiled) => set({ veiled }),
  setAspect: (id, aspect) =>
    set((state) => (state.aspects[id] === aspect ? state : { aspects: { ...state.aspects, [id]: aspect } })),
  setWhereabouts: (place, here) => set({ place, here }),
  setHasMoved: () => set((state) => (state.hasMoved ? state : { hasMoved: true })),
  setLandingScroll: (landingScroll) => set({ landingScroll }),
}));
