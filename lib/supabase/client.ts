import { createClient as create, type SupabaseClient } from "@supabase/supabase-js";

let shared: SupabaseClient | undefined;

/** What anyone may do with the public key: read what is on show, count visits and send pictures. Nobody signs in with it. */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return (shared ??= create(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
}
