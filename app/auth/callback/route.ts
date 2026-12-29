import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Where the link in the confirmation email leads. The redirects name no host, because on our server the request doesn't know it. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = code ? await createClient() : null;
  const confirmed = supabase && !(await supabase.auth.exchangeCodeForSession(code!)).error;
  redirect(confirmed ? "/studio" : "/sign-in?error=confirmation");
}
