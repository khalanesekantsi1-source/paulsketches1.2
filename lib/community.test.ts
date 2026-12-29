import { expect, test } from "vitest";
import { authorOf } from "./community";

const sekantsi = { display_name: " Sekantsi Khalane ", district: "Maseru" };

test("a post names its author, whichever way the database hands the profile over", () => {
  expect(authorOf({ profiles: sekantsi })).toEqual({ name: "Sekantsi Khalane", district: "Maseru" });
  expect(authorOf({ profiles: [sekantsi] })).toEqual({ name: "Sekantsi Khalane", district: "Maseru" });
});

test("an author without a name still gets one", () => {
  expect(authorOf({ profiles: null })).toEqual({ name: "Independent artist", district: null });
  expect(authorOf({ profiles: { display_name: "", district: null } })).toEqual({ name: "Independent artist", district: null });
});
