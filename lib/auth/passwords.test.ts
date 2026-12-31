import { hashSync } from "bcryptjs";
import { expect, test } from "vitest";
import { hashPassword, verifyPassword } from "./passwords";

test("a password chosen when accounts were at Supabase still works", async () => {
  const hash = hashSync("right one", 4);
  expect(hash).toMatch(/^\$2/);
  expect(await verifyPassword({ hash, password: "right one" })).toBe(true);
  expect(await verifyPassword({ hash, password: "wrong one" })).toBe(false);
});

test("so does a new one", async () => {
  const hash = await hashPassword("right one");
  expect(hash).not.toContain("right one");
  expect(hash).not.toMatch(/^\$2/);
  expect(await verifyPassword({ hash, password: "right one" })).toBe(true);
  expect(await verifyPassword({ hash, password: "wrong one" })).toBe(false);
});
