import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { limiter, visitorOf } from "./limit";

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

test("a home's IPv6 addresses count as one visitor", () => {
  const visitor = (ip?: string) => visitorOf(new Headers(ip ? { "cf-connecting-ip": ip } : {}));
  expect(visitor("203.0.113.9")).toBe("203.0.113.9");
  expect(visitor("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2");
  expect(visitor("2001:db8:1:2::1")).toBe("2001:db8:1:2");
  expect(visitor("2001:db8::1")).toBe(visitor("2001:db8::2"));
  expect(visitor()).toBeNull();
});
