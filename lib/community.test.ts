import { expect, test } from "vitest";
import { authorOf } from "./community";

test("a post names its author", () => {
  expect(authorOf({ author: { display_name: " Sekantsi Khalane ", district: "Maseru" } })).toEqual({ name: "Sekantsi Khalane", district: "Maseru" });
});

test("an author without a name still gets one", () => {
  expect(authorOf({ author: { display_name: "", district: "" } })).toEqual({ name: "Independent artist", district: null });
});
