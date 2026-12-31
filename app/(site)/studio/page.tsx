import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { privatePage } from "@/lib/seo";
import { loadStudio } from "@/lib/studio";
import StudioClient from "./studio-client";

export const metadata = privatePage("Artist studio");

export default async function StudioPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  return <StudioClient viewer={viewer} initial={await loadStudio(viewer)} />;
}
