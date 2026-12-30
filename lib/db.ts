import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

/** Supabase allows 15 connections in all, and the live site and staging share them. */
const MOST_CONNECTIONS = 4;

const kept = globalThis as { paulssketchesDb?: PrismaClient };

/** Whether this copy of the site can reach the accounts and everything signed-in people do. */
export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

/**
 * The database, for the server only. It passes the row rules that limit visitors' browsers, so whoever calls this has to
 * check who is asking first. Made on first use, because the site is built without a database.
 */
export function db(): PrismaClient {
  if (kept.paulssketchesDb) return kept.paulssketchesDb;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL isn’t set, so accounts, the studio and the admin pages can’t work.");
  // Kept across the reloads `next dev` does, which would otherwise each leave connections open.
  kept.paulssketchesDb = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: MOST_CONNECTIONS }) });
  return kept.paulssketchesDb;
}
