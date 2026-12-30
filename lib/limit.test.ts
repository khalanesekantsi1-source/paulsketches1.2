import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { limiter } from "./limit";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("so many are let through, for each key, until the time has passed", () => {
  const allow = limiter(2, 1000);
  expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([true, true, false, true]);
  vi.advanceTimersByTime(999);
  expect(allow("a")).toBe(false);
  vi.advanceTimersByTime(1);
  expect(allow("a")).toBe(true);
});

test("being refused doesn't make the wait longer", () => {
  const allow = limiter(1, 1000);
  allow("a");
  vi.advanceTimersByTime(900);
  allow("a");
  vi.advanceTimersByTime(100);
  expect(allow("a")).toBe(true);
});
