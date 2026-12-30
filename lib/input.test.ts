import { expect, test } from "vitest";
import { isId, link, list, number, text } from "./input";

test("text is trimmed, and anything else is empty", () => {
  expect(text("  Blue hills ")).toBe("Blue hills");
  for (const value of [undefined, null, 5, ["a"], { not: "" }]) expect(text(value)).toBe("");
});

test("an id is a UUID, and never a query in disguise", () => {
  expect(isId("0b0e7a52-2f0c-4a7e-9d0e-0d1c8f0a7b11")).toBe(true);
  for (const value of ["", "1", { not: "" }, ["0b0e7a52-2f0c-4a7e-9d0e-0d1c8f0a7b11"], null]) expect(isId(value)).toBe(false);
});

test("a list holds the filled-in texts", () => {
  expect(list([" wool ", "", 5, "clay"])).toEqual(["wool", "clay"]);
  expect(list("wool")).toEqual([]);
});

test("a number is within its limits, empty, or wrong", () => {
  expect(number(20, 1, 1000)).toBe(20);
  expect(number(null, 1, 1000)).toBeNull();
  for (const value of [0, 1001, NaN, Infinity, "20", {}]) expect(number(value, 1, 1000)).toBeUndefined();
});

test("a link leads to a website", () => {
  expect(link("https://example.com/me")).toBe("https://example.com/me");
  expect(link("")).toBeNull();
  for (const value of ["javascript:alert(1)", "data:text/html,x", "example", "ftp://example.com"]) expect(link(value)).toBeUndefined();
});
