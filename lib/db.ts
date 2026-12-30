import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

/** Supabase allows 15 connections in all, and the live site and staging share them. */
const MOST_CONNECTIONS = 4;

const kept = globalThis as { paulssketchesDb?: PrismaClient };

/** Whether this copy of the site can reach the accounts and everything signed-in people do. */
export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

const LOCAL = ["127.0.0.1", "localhost", "host.docker.internal"];

/**
 * How to reach the database. Unless it's on this computer the connection is encrypted, whatever the address says, and only
 * with a server that proves it's Supabase's. Its certificate is in prisma/supabase-ca.crt, which the Dockerfile adds.
 */
export function settingsFor(address: string) {
  const url = new URL(address);
  // The driver would let this win over `ssl`.
  url.searchParams.delete("sslmode");
  return { connectionString: url.href, ssl: LOCAL.includes(url.hostname) ? false : { rejectUnauthorized: true } };
}

/**
 * The database, for the server only. It passes the row rules that limit visitors' browsers, so whoever calls this has to
 * check who is asking first. Made on first use, because the site is built without a database.
 */
export function db(): PrismaClient {
  if (kept.paulssketchesDb) return kept.paulssketchesDb;
  const address = process.env.DATABASE_URL;
  if (!address) throw new Error("DATABASE_URL isn’t set, so accounts, the studio and the admin pages can’t work.");
  // Kept across the reloads `next dev` does, which would otherwise each leave connections open.
  kept.paulssketchesDb = new PrismaClient({ adapter: new PrismaPg({ ...settingsFor(address), max: MOST_CONNECTIONS }) });
  return kept.paulssketchesDb;
}
