import { beforeEach, expect, test } from "vitest";
import { useGallery } from "./store";

const { getState, getInitialState, setState } = useGallery;
beforeEach(() => setState(getInitialState(), true));

test("closing a piece remembers which, and where the visitor stood", () => {
  const { send, setWhereabouts } = getState();
  send({ type: "VIEW", slug: "a" });
  setWhereabouts(0, { x: 1, z: -2 });
  send({ type: "CLOSE" });
  expect(getState().closed).toEqual({ slug: "a", at: { x: 1, z: -2 } });
});

test("leaving forgets it", () => {
  const { send } = getState();
  send({ type: "VIEW", slug: "a" });
  send({ type: "CLOSE" });
  send({ type: "LEAVE" });
  expect(getState().closed).toBeNull();
});

test("the page can be used while the gallery goes on loading in its place", () => {
  getState().rest();
  expect(getState()).toMatchObject({ revealed: true, resting: true });
});

test("the wait in its place ends when the visitor goes in, or when there will be no gallery", () => {
  getState().rest();
  getState().send({ type: "ENTER" });
  expect(getState().resting).toBe(false);
  setState(getInitialState(), true);
  getState().rest();
  getState().setBroken();
  expect(getState().resting).toBe(false);
});
