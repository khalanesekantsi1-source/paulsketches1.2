import { GalleryShell } from "@/components/gallery/gallery-shell";
import { withPreviewRooms } from "@/lib/gallery/preview-rooms";
import { loadWorks } from "@/lib/gallery/works";
import { createClient } from "@/lib/supabase/server";

export default async function SpaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const db = await createClient();
  const { works, failed } = db ? await loadWorks(db) : { works: [], failed: true };
  return (
    <GalleryShell works={withPreviewRooms(works, process.env.NODE_ENV)} failed={failed}>
      {children}
    </GalleryShell>
  );
}
