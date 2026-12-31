import { getViewerAndStay } from "@/lib/auth/viewer";

/** Who is looking, for the browser: the counters leave out administrators and artists' looks at their own work. */
export async function GET() {
  const viewer = await getViewerAndStay();
  return Response.json({ id: viewer?.id ?? null, isAdmin: viewer?.role === "admin" }, { headers: { "Cache-Control": "private, no-store" } });
}
