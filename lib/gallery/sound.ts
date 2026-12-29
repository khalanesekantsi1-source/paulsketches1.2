import type { Stage } from "./stage";

/** How the music sounds from where the visitor is. Walls and distance take the volume down and the high notes away. */
export const HEARD = {
  inside: { volume: 1, highest: 18000 },
  outside: { volume: 0.4, highest: 700 },
};

type Whereabouts = { stage: Stage; sound: boolean; revealed: boolean; resting: boolean; doorsOpen: boolean };

/** Where the visitor hears the music from, or null when there should be none. */
export function heardFrom({ stage, sound, revealed, resting, doorsOpen }: Whereabouts): keyof typeof HEARD | null {
  if (!sound || !revealed || resting) return null;
  if (stage === "landing" || stage === "leaving") return "outside";
  return stage === "entering" && !doorsOpen ? "outside" : "inside";
}
