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
