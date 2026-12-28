export type Stage = "landing" | "entering" | "inside" | "viewing" | "leaving";
export type StageState = { stage: Stage; slug: string | null };
export type StageEvent =
  | { type: "ENTER" | "ARRIVED" | "CLOSE" | "LEAVE" | "LEFT" }
  /** VIEW follows a link, so it works from anywhere. PICK is a choice made inside the gallery. */
  | { type: "VIEW" | "PICK"; slug: string };

/** Where the visitor is after an event. Returns the same object when the event has no effect. */
export function nextStage(state: StageState, event: StageEvent): StageState {
  const { stage, slug } = state;
  switch (event.type) {
    case "ENTER":
      return stage === "landing" || stage === "leaving" ? { stage: "entering", slug: null } : state;
    case "ARRIVED":
      return stage === "entering" ? { stage: "inside", slug: null } : state;
    case "PICK":
      return stage === "inside" || stage === "viewing" ? nextStage(state, { type: "VIEW", slug: event.slug }) : state;
    case "VIEW":
      return stage === "viewing" && slug === event.slug ? state : { stage: "viewing", slug: event.slug };
    case "CLOSE":
      return stage === "viewing" ? { stage: "inside", slug: null } : state;
    case "LEAVE":
      return stage === "landing" || stage === "leaving" ? state : { stage: "leaving", slug: null };
    case "LEFT":
      return stage === "leaving" ? { stage: "landing", slug: null } : state;
  }
}

/** The artwork named in a link such as /gallery#piece=milk-n-honey. */
export function pieceFromHash(hash: string): string | null {
  const encoded = /^#piece=(.+)$/.exec(hash)?.[1];
  if (!encoded) return null;
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}
