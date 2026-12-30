import { connection } from "next/server";
import { createClient as create } from "./client";

/** The same public client, for pages. They wait for a visitor first, or `next build` would keep the gallery as it was that day. */
export async function createClient() {
  await connection();
  return create();
}
