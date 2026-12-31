import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import { db } from "@/lib/db";

/** For *.db.test.ts. Fixed to this computer, because the tests empty the database. */
export const OWNER_URL = "postgresql://postgres:postgres@127.0.0.1:56322/postgres";

/** What anyone can do with the public key that's in the site's pages. */
export const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });

/** Runs SQL as the database's owner. Without values it may be several statements, and the last one's rows come back. */
export async function sql<Row = Record<string, unknown>>(text: string, values?: unknown[], address = OWNER_URL): Promise<Row[]> {
  const client = new Client({ connectionString: address });
  await client.connect();
  try {
    const answer = await client.query(text, values);
    return (Array.isArray(answer) ? answer.at(-1) : answer).rows;
  } finally {
    await client.end();
  }
}

export const copyAccounts = () => sql<{ email: string; reason: string; can_sign_in: boolean }>(readFileSync("prisma/copy-accounts.sql", "utf8"));

/** Puts the database back to having nobody and nothing in it. */
export async function emptyDatabase() {
  await sql(`truncate public.profiles, public.artworks, public.inquiries, public.art_searches, public.site_visits cascade;
    truncate accounts."user", accounts.verification, accounts.code_limit cascade;
    delete from auth.users;`);
}

type Person = { role?: "artist" | "admin"; approved?: boolean; name?: string; email?: string };

/** Someone with an account and a profile. */
export async function makePerson({ role = "artist", approved = true, name = "Lerato", email }: Person = {}) {
  const id = randomUUID();
  const address = email ?? `${id}@example.com`;
  await db().user.create({ data: { id, name, email: address, emailVerified: true } });
  await db().profiles.create({ data: { id, display_name: name, role, approved } });
  return { id, name, email: address, role, approved };
}
