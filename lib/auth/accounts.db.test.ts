import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/lib/db";
import { anon, copyAccounts, emptyDatabase, sql } from "@/lib/testing/database";

const HASH = "$2a$10$abcdefghijklmnopqrstuuJ1vZ2q3w4e5r6t7y8u9i0o1p2a3s4d5";

/** Someone who signed up through Supabase, which gives them a profile too. */
async function signedUpBefore({ email = "Lerato@Example.com", confirmed = true, more = {} as Record<string, unknown> } = {}) {
  const id = randomUUID();
  const row = { id, email, encrypted_password: HASH, email_confirmed_at: confirmed ? "2026-12-01" : null, created_at: "2026-11-30", raw_user_meta_data: { display_name: "Lerato" }, ...more };
  const names = Object.keys(row);
  await sql(`insert into auth.users (${names.join(", ")}) values (${names.map((_, i) => "$" + (i + 1)).join(", ")})`, Object.values(row));
  return id;
}

beforeEach(emptyDatabase);

test("a copied account keeps its id, password and confirmed address", async () => {
  const id = await signedUpBefore();
  expect(await copyAccounts()).toEqual([]);

  const copied = await db().user.findUniqueOrThrow({ where: { id }, include: { accounts: true } });
  expect(copied).toMatchObject({ id, email: "lerato@example.com", name: "Lerato", emailVerified: true });
  expect(copied.createdAt.toISOString().slice(0, 4)).toBe("2026");
  expect(copied.accounts).toHaveLength(1);
  expect(copied.accounts[0]).toMatchObject({ providerId: "credential", accountId: id, password: HASH });
});

test("an address nobody confirmed stays unconfirmed", async () => {
  const id = await signedUpBefore({ confirmed: false });
  await copyAccounts();
  expect((await db().user.findUniqueOrThrow({ where: { id } })).emailVerified).toBe(false);
});

test("the name comes from the profile, which may have been changed since", async () => {
  const id = await signedUpBefore();
  await db().profiles.update({ where: { id }, data: { display_name: "Lerato M." } });
  await copyAccounts();
  expect((await db().user.findUniqueOrThrow({ where: { id } })).name).toBe("Lerato M.");
});

test("copying again adds nothing twice, keeps a new password, and picks up a confirmation", async () => {
  const id = await signedUpBefore({ confirmed: false });
  await copyAccounts();
  await db().account.updateMany({ where: { userId: id }, data: { password: "changed since" } });
  await sql("update auth.users set email_confirmed_at = now() where id = $1", [id]);
  await copyAccounts();

  const copied = await db().user.findUniqueOrThrow({ where: { id }, include: { accounts: true } });
  expect(copied.emailVerified).toBe(true);
  expect(copied.accounts.map((account) => account.password)).toEqual(["changed since"]);
});

test("a confirmation is never taken back", async () => {
  const id = await signedUpBefore({ confirmed: false });
  await copyAccounts();
  await db().user.update({ where: { id }, data: { emailVerified: true } });
  await copyAccounts();
  expect((await db().user.findUniqueOrThrow({ where: { id } })).emailVerified).toBe(true);
});

test("whoever isn't copied is listed with the reason", async () => {
  await signedUpBefore({ email: "banned@example.com", more: { banned_until: "2999-01-01" } });
  await signedUpBefore({ email: "deleted@example.com", more: { deleted_at: "2026-12-01" } });
  await db().user.create({ data: { name: "New", email: "taken@example.com" } });
  await signedUpBefore({ email: "taken@example.com" });

  const left = await copyAccounts();
  expect(left.map((row) => row.email).sort()).toEqual(["banned@example.com", "deleted@example.com", "taken@example.com"]);
  expect(left.find((row) => row.email === "taken@example.com")?.reason).toContain("already");
  expect(await db().user.count()).toBe(1);
});

test("someone banned after they were copied is listed, because they can still sign in", async () => {
  const id = await signedUpBefore();
  await copyAccounts();
  await sql("update auth.users set banned_until = '2999-01-01' where id = $1", [id]);
  expect(await copyAccounts()).toMatchObject([{ email: "Lerato@Example.com", reason: "is banned", can_sign_in: true }]);
});

test("accounts can't be read or written with the public key", async () => {
  await signedUpBefore();
  await copyAccounts();
  for (const table of ["user", "session", "account", "verification", "code_limit"]) {
    expect((await anon().schema("accounts" as "public").from(table).select("*")).error).not.toBeNull();
    for (const role of ["anon", "authenticated"]) {
      await expect(sql(`begin; set local role ${role}; select * from accounts."${table}"; commit;`)).rejects.toThrow("permission denied");
    }
  }
  expect((await anon().from("_prisma_migrations").select("*")).data ?? []).toEqual([]);
});

test("the site's own database user changes rows but not tables", async () => {
  const asSite = (text: string) => sql(text, undefined, process.env.DATABASE_URL);
  await signedUpBefore();
  await copyAccounts();
  await asSite(`update public.profiles set bio = 'Hello'`);
  await asSite(`update accounts."user" set name = 'Hello'`);
  expect((await db().profiles.findFirstOrThrow()).bio).toBe("Hello");
  expect((await db().user.findFirstOrThrow()).name).toBe("Hello");
  for (const text of ["drop table public.artworks", "alter table public.artworks disable row level security", "create table public.x (id int)", "select * from public._prisma_migrations", "select * from auth.users"]) {
    await expect(asSite(text), text).rejects.toThrow(/permission denied|must be owner/);
  }
});

test("a new account can have a profile although Supabase doesn't know it", async () => {
  const id = randomUUID();
  await expect(db().profiles.create({ data: { id, display_name: "New" } })).resolves.toMatchObject({ id, approved: false, role: "artist" });
});
