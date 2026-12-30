import { expect, test } from "vitest";
import { settingsFor } from "./db";

test("only a database on this computer is spoken to without encryption", () => {
  for (const host of ["127.0.0.1", "localhost", "host.docker.internal"]) expect(settingsFor(`postgresql://site:x@${host}:56322/postgres`).ssl, host).toBe(false);
  expect(settingsFor("postgresql://site.abc:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres").ssl).toEqual({ rejectUnauthorized: true });
});

test("an address can't turn the encryption off", () => {
  const { connectionString, ssl } = settingsFor("postgresql://site:x@db.example.com:5432/postgres?sslmode=disable");
  expect(ssl).toEqual({ rejectUnauthorized: true });
  expect(connectionString).not.toContain("sslmode");
});
