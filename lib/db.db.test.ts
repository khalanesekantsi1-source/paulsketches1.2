import { afterEach, expect, test, vi } from "vitest";
import { db } from "./db";

afterEach(() => vi.unstubAllEnvs());

test("reads the gallery's tables", async () => {
  expect(await db().artworks.count()).toBeGreaterThanOrEqual(0);
});

test("keeps one client", () => {
  expect(db()).toBe(db());
});

test("says what is missing without DATABASE_URL", async () => {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", "");
  vi.stubGlobal("paulssketchesDb", undefined);
  const fresh = await import("./db");
  expect(() => fresh.db()).toThrow("DATABASE_URL");
  vi.unstubAllGlobals();
});
