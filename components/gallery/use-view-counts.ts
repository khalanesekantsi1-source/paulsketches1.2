"use client";

import { useEffect } from "react";
import { useGallery } from "@/lib/gallery/store";
import type { GalleryWork } from "@/lib/gallery/types";
import { viewCounter, viewerKey } from "@/lib/gallery/views";
import { createClient } from "@/lib/supabase/client";

/** Counts looks at pieces for their artists. Only on the live site, so development never adds to the numbers. */
export function useViewCounts(works: GalleryWork[]) {
  useEffect(() => {
    const db = process.env.NODE_ENV === "production" ? createClient() : null;
    if (!db) return;
    const visitor = db.auth.getSession().then(({ data }) => data.session?.user.id ?? null, () => null);
    const count = viewCounter(async (id) => {
      await db.from("art_views").insert({ artwork_id: id, viewer_key: viewerKey() });
    });
    const look = async (slug: string | null) => {
      const work = works.find((each) => each.slug === slug);
      if (work) count(work, await visitor);
    };
    look(useGallery.getState().slug);
    return useGallery.subscribe((state, previous) => {
      if (state.slug !== previous.slug) look(state.slug);
    });
  }, [works]);
}
