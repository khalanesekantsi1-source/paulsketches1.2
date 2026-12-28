import { expect, test } from "vitest";
import { isActive } from "./nav-links";

test("the 3D gallery link is current only inside the gallery", () => {
  expect(isActive("/", "/gallery")).toBe(false);
  expect(isActive("/gallery", "/gallery")).toBe(true);
});

test("a section stays current on its own pages", () => {
  expect(isActive("/artists/123", "/artists")).toBe(true);
  expect(isActive("/discover", "/artists")).toBe(false);
});
