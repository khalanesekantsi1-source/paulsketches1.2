import type { SupabaseClient } from "@supabase/supabase-js";

/** Whether the gallery's own people are looking, so that they can be left out of the numbers. */
export async function isAdministrator(db: SupabaseClient): Promise<boolean> {
  const { data } = await db.auth.getSession();
  if (!data.session) return false;
  const { data: profile, error } = await db.from("profiles").select("role").eq("id", data.session.user.id).maybeSingle();
  // When it can't be told, leaving a visit out does less harm than counting the gallery's own.
  return Boolean(error) || profile?.role === "admin";
}
