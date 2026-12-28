import { beforeEach, expect, test } from "vitest";
import { viewCounter } from "./views";

let now = 0;
let saved: string[] = [];
const work = { id: "a", artistId: "owner", isCopy: false };
const counter = () => viewCounter(async (id) => { saved.push(id); }, () => now);

beforeEach(() => {
  now = 1_000_000;
  saved = [];
});

test("a piece counts at most once every 30 minutes", () => {
  const count = counter();
  count(work, null);
  now += 29 * 60_000;
  count(work, null);
  expect(saved).toEqual(["a"]);
  now += 60_000;
  count(work, null);
  expect(saved).toEqual(["a", "a"]);
});

test("each piece counts separately", () => {
  const count = counter();
  count(work, null);
  count({ ...work, id: "b" }, "someone else");
  expect(saved).toEqual(["a", "b"]);
});

test("artists looking at their own work and development copies never count", () => {
  const count = counter();
  count(work, "owner");
  count({ ...work, isCopy: true }, null);
  expect(saved).toEqual([]);
});

test("a failed save is not the visitor's problem", async () => {
  const count = viewCounter(async () => { throw new Error("offline"); }, () => now);
  expect(() => count(work, null)).not.toThrow();
  await Promise.resolve();
});
