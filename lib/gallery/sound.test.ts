import { expect, test } from "vitest";
import { heardFrom } from "./sound";

const landing = { stage: "landing", sound: true, revealed: true, resting: false, doorsOpen: true } as const;

test("outside, the music is heard from inside the building", () => {
  expect(heardFrom(landing)).toBe("outside");
  expect(heardFrom({ ...landing, stage: "leaving" })).toBe("outside");
});

test("it opens up on the way in", () => {
  expect(heardFrom({ ...landing, stage: "entering" })).toBe("inside");
  expect(heardFrom({ ...landing, stage: "inside" })).toBe("inside");
  expect(heardFrom({ ...landing, stage: "viewing" })).toBe("inside");
});

test("closed doors keep it in", () => {
  expect(heardFrom({ ...landing, stage: "entering", doorsOpen: false })).toBe("outside");
  // A link straight to a piece never waits at the doors.
  expect(heardFrom({ ...landing, stage: "viewing", doorsOpen: false })).toBe("inside");
});

test("there is none until there is a gallery for it to come from", () => {
  expect(heardFrom({ ...landing, resting: true })).toBeNull();
});

test("there is none behind the loading screen, or for a visitor who turned it off", () => {
  expect(heardFrom({ ...landing, revealed: false })).toBeNull();
  expect(heardFrom({ ...landing, sound: false })).toBeNull();
});
