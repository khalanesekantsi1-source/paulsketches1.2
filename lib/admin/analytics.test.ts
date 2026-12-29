import { expect, test } from "vitest";
import { change, lastDays, perDay, rank, seconds, startOf, topWorks, visitsPerDay } from "./analytics";

const now = new Date("2026-12-29T10:00:00Z");

test("the last days end today, in Lesotho", () => {
  expect(lastDays(3, now)).toEqual(["2026-12-27", "2026-12-28", "2026-12-29"]);
  expect(lastDays(1, new Date("2026-12-29T23:00:00Z"))).toEqual(["2026-12-30"]);
  expect(startOf("2026-12-29")).toBe("2026-12-28T22:00:00.000Z");
});

test("a visitor who comes twice in a day is two visits and one visitor", () => {
  const rows = [
    { visitor_key: "a", created_at: "2026-12-28T08:00:00Z" },
    { visitor_key: "a", created_at: "2026-12-28T12:00:00Z" },
    { visitor_key: "b", created_at: "2026-12-29T08:00:00Z" },
  ];
  expect(visitsPerDay(rows, lastDays(2, now), "2026-12-28")).toEqual([
    { day: "2026-12-28", visits: 2, visitors: 1 },
    { day: "2026-12-29", visits: 1, visitors: 1 },
  ]);
});

test("days before counting began are unknown, not zero", () => {
  expect(visitsPerDay([], lastDays(3, now), "2026-12-29")).toEqual([
    { day: "2026-12-27", visits: null, visitors: null },
    { day: "2026-12-28", visits: null, visitors: null },
    { day: "2026-12-29", visits: 0, visitors: 0 },
  ]);
  expect(perDay([], ["2026-12-28"], null)).toEqual([{ day: "2026-12-28", count: null }]);
});

test("change is measured only against a period that was fully counted", () => {
  expect(change(15, 10)).toBe(50);
  expect(change(5, 10)).toBe(-50);
  expect(change(5, 0)).toBeNull();
  expect(change(5, null)).toBeNull();
});

test("works are ranked by views, with how long people looked", () => {
  const works = [{ id: "1", title: "One", slug: "one", artist_credit: "A" }, { id: "2", title: "Two", slug: "two", artist_credit: null }];
  const views = [{ artwork_id: "2" }, { artwork_id: "2" }, { artwork_id: "1" }, { artwork_id: "deleted" }];
  const looks = [{ artwork_id: "1", duration_ms: 4000 }, { artwork_id: "1", duration_ms: 8000 }];
  expect(topWorks(works, views, looks)).toEqual([
    { id: "2", title: "Two", slug: "two", artist: null, views: 2, looks: 0, averageMs: 0 },
    { id: "1", title: "One", slug: "one", artist: "A", views: 1, looks: 2, averageMs: 6000 },
  ]);
});

test("the same search counts together however it is typed", () => {
  expect(rank(["Clay", " clay ", "wool"].map((q) => q.trim().toLowerCase()))).toEqual([{ name: "clay", count: 2 }, { name: "wool", count: 1 }]);
});

test("times read naturally", () => {
  expect(seconds(0)).toBe("0 s");
  expect(seconds(41_600)).toBe("42 s");
  expect(seconds(60_000)).toBe("1 min");
  expect(seconds(95_000)).toBe("1 min 35 s");
});
