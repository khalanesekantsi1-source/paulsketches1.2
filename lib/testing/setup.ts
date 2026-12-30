import { OWNER_URL, sql } from "./database";

/** The tests use the database as the site does, through its own user, so a missing permission shows up here. */
export default async function setup() {
  const { hostname } = new URL(OWNER_URL);
  if (!["127.0.0.1", "localhost"].includes(hostname)) throw new Error(`These tests empty the database, so it must be on this computer, not ${hostname}.`);
  await sql("alter role site login password 'site'");
}
