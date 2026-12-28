"use client";

import { useEffect, useState } from "react";
import { withPreviewRooms } from "@/lib/gallery/preview-rooms";
import { useGallery } from "@/lib/gallery/store";
import type { GalleryWork } from "@/lib/gallery/types";
import { loadWorks, withNews } from "@/lib/gallery/works";
import { createClient } from "@/lib/supabase/client";

/** Several changes often arrive together. */
const SETTLE_MS = 600;

/**
 * The works to hang. While someone is inside, changes to a piece show straight away, but the building
 * and what hangs in it stay put until they have left.
 */
export function useLiveWorks(works: GalleryWork[], inGallery: boolean): GalleryWork[] {
  const [hanging, setHanging] = useState(works);

  useEffect(() => {
    const db = inGallery ? createClient() : null;
    if (!db) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest: GalleryWork[] | null = null;

    const refresh = async () => {
      const { works: loaded, failed } = await loadWorks(db);
      if (!current || failed) return;
      latest = withPreviewRooms(loaded, process.env.NODE_ENV);
      setHanging((hung) => withNews(hung, loaded));
    };
    const channel = db
      .channel("gallery-artworks")
      .on("postgres_changes", { event: "*", schema: "public", table: "artworks" }, () => {
        clearTimeout(timer);
        timer = setTimeout(refresh, SETTLE_MS);
      })
      .subscribe();

    return () => {
      current = false;
      clearTimeout(timer);
      db.removeChannel(channel);
      if (!latest) return;
      const next = latest;
      // Wait for the walk out to finish before changing the walls.
      const rehang = () => {
        if (useGallery.getState().stage !== "landing") return false;
        setHanging(next);
        return true;
      };
      if (rehang()) return;
      const stop = useGallery.subscribe(() => {
        const { stage } = useGallery.getState();
        if (stage !== "leaving") stop();
        rehang();
      });
    };
  }, [inGallery]);

  return hanging;
}
