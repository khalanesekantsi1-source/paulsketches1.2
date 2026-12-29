import { expect, test } from "vitest";
import { isBot, isCounted, lesothoDay, sectionOf } from "./audience";

test("only the real site's addresses count towards the numbers", () => {
  const hosts = "paulsketches.dartcloud.tech,example.com";
  expect(isCounted("example.com", hosts)).toBe(true);
  expect(isCounted("example.com:443", hosts)).toBe(true);
  expect(isCounted("staging.paulsketches.dartcloud.tech", hosts)).toBe(false);
  expect(isCounted("localhost", hosts)).toBe(false);
  // Staging is built with none.
  expect(isCounted("", "")).toBe(false);
});

test("a day begins at midnight in Lesotho", () => {
  expect(lesothoDay("2026-12-28T21:59:59Z")).toBe("2026-12-28");
  expect(lesothoDay("2026-12-28T22:00:00Z")).toBe("2026-12-29");
});

test("addresses belong to a part of the site", () => {
  expect(sectionOf("/")).toBe("Home");
  expect(sectionOf("/gallery")).toBe("3D gallery");
  expect(sectionOf("/artwork/the-quiet-crown")).toBe("Artworks");
  expect(sectionOf("/artists/123")).toBe("Artists");
  expect(sectionOf("/privacy")).toBe("Other pages");
});

test("the admin pages are nobody's visit", () => {
  expect(sectionOf("/admin")).toBeNull();
  expect(sectionOf("/admin/analytics")).toBeNull();
  expect(sectionOf("/auth/callback")).toBeNull();
});

test("search engines and link previews are not visitors", () => {
  expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
  expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1")).toBe(false);
});
