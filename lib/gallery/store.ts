import { create } from "zustand";
import type { Place } from "./plan";
import { nextStage, type StageEvent, type StageState } from "./stage";

type GalleryState = StageState & {
  /** The scene has drawn its first frame. */
  ready: boolean;
  /** Width over height of images that have loaded, by work id. */
  aspects: Record<string, number>;
  place: Place;
  landingScroll: number;
  send(event: StageEvent): void;
  setReady(ready: boolean): void;
  setAspect(id: string, aspect: number): void;
  setPlace(place: Place): void;
  setLandingScroll(y: number): void;
};

export const useGallery = create<GalleryState>()((set) => ({
  stage: "landing",
  slug: null,
  ready: false,
  aspects: {},
  place: 0,
  landingScroll: 0,
  send: (event) => set((state) => nextStage(state, event)),
  setReady: (ready) => set({ ready }),
  setAspect: (id, aspect) =>
    set((state) => (state.aspects[id] === aspect ? state : { aspects: { ...state.aspects, [id]: aspect } })),
  setPlace: (place) => set({ place }),
  setLandingScroll: (landingScroll) => set({ landingScroll }),
}));
