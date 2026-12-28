import { expect, test } from "vitest";
import { nextStage, pieceFromHash, type StageEvent, type StageState } from "./stage";

const view = (slug: string): StageEvent => ({ type: "VIEW", slug });
type Step = Exclude<StageEvent["type"], "VIEW" | "PICK"> | StageEvent;

function run(...steps: Step[]) {
  let state: StageState = { stage: "landing", slug: null };
  return steps.map((step) => {
    state = nextStage(state, typeof step === "string" ? { type: step } : step);
    return state.stage;
  });
}

test("the normal visit", () =>
  expect(run("ENTER", "ARRIVED", view("a"), view("b"), "CLOSE", "LEAVE", "LEFT")).toEqual(
    ["entering", "inside", "viewing", "viewing", "inside", "leaving", "landing"]));

test("a direct link skips the walk", () => expect(run(view("a"))).toEqual(["viewing"]));

test("changing your mind reverses", () =>
  expect(run("ENTER", "LEAVE", "ENTER", "ARRIVED")).toEqual(["entering", "leaving", "entering", "inside"]));

test("the piece in view is remembered, then forgotten", () => {
  const viewing = nextStage({ stage: "inside", slug: null }, view("a"));
  expect(viewing.slug).toBe("a");
  expect(nextStage(viewing, view("b")).slug).toBe("b");
  expect(nextStage(viewing, { type: "CLOSE" }).slug).toBeNull();
  expect(nextStage(viewing, { type: "LEAVE" }).slug).toBeNull();
});

test("artworks can only be picked from inside", () => {
  const pick: StageEvent = { type: "PICK", slug: "a" };
  for (const stage of ["landing", "entering", "leaving"] as const) {
    const state = { stage, slug: null };
    expect(nextStage(state, pick)).toBe(state);
  }
  expect(nextStage({ stage: "inside", slug: null }, pick)).toEqual({ stage: "viewing", slug: "a" });
  expect(nextStage({ stage: "viewing", slug: "b" }, pick)).toEqual({ stage: "viewing", slug: "a" });
});

test("late or repeated events change nothing", () => {
  const leaving = { stage: "leaving", slug: null } as const;
  expect(nextStage(leaving, { type: "ARRIVED" })).toBe(leaving);
  const entering = { stage: "entering", slug: null } as const;
  expect(nextStage(entering, { type: "ENTER" })).toBe(entering);
  expect(nextStage(entering, { type: "LEFT" })).toBe(entering);
  const viewing = { stage: "viewing", slug: "a" } as const;
  expect(nextStage(viewing, { type: "ENTER" })).toBe(viewing);
  expect(nextStage(viewing, view("a"))).toBe(viewing);
  const landing = { stage: "landing", slug: null } as const;
  expect(nextStage(landing, { type: "LEAVE" })).toBe(landing);
  expect(nextStage(landing, { type: "CLOSE" })).toBe(landing);
});

test.each([
  ["#piece=milk-n-honey", "milk-n-honey"], ["#piece=a%20b", "a b"], ["#piece=%E0%A4%A", null],
  ["#piece=", null], ["", null], ["#other", null],
])("hash %s", (hash, slug) => expect(pieceFromHash(hash)).toBe(slug));
