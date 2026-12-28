import { beforeEach, expect, test } from "vitest";
import { nextLesson } from "./guide";
import { useGallery } from "./store";

const { getState, getInitialState, setState } = useGallery;
beforeEach(() => setState(getInitialState(), true));

test("lessons come in order, skipping what the visitor has already done", () => {
  expect(nextLesson([])).toBe("look");
  expect(nextLesson(["walk"])).toBe("look");
  expect(nextLesson(["look", "walk"])).toBe("through");
  expect(nextLesson(["through", "look", "walk"])).toBeNull();
});

test("doing something once is enough, and doing it again changes nothing", () => {
  getState().learn("look");
  const { learned } = getState();
  expect(learned).toEqual(["look"]);
  getState().learn("look");
  expect(getState().learned).toBe(learned);
});

test("the guide can be asked for again from the start", () => {
  getState().learn("look");
  getState().setGuide(false);
  getState().setGuide(true);
  expect(getState().guide).toBe(true);
  expect(getState().learned).toEqual([]);
});
