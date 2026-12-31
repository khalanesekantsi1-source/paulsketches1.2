"use client";

import { useEffect } from "react";
import { isCounted } from "@/lib/audience";
import { useGallery } from "@/lib/gallery/store";
import type { GalleryWork } from "@/lib/gallery/types";
import { lookTimer, viewCounter, viewerKey } from "@/lib/gallery/views";
import { whoIsLooking } from "@/lib/auth/who-is-looking";
import { createClient } from "@/lib/supabase/client";

const LONGEST_LOOK_MS = 86_400_000;

/** Sent so that it still arrives when the visitor closes the page. */
function saveLook(artworkId: string, ms: number) {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/artwork_engagement_events", {
    method: "POST",
    keepalive: true,
    headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" },
    // The database refuses keys shorter than eight letters.
    body: JSON.stringify({ artwork_id: artworkId, session_key: viewerKey().padEnd(8, "-"), duration_ms: Math.min(Math.round(ms), LONGEST_LOOK_MS) }),
  }).catch(() => {});
}

/** Counts looks at pieces, and how long they last, for their artists and the gallery. Only on the real site, and never for administrators. */
export function useViewCounts(works: GalleryWork[]) {
  useEffect(() => {
    const db = isCounted(window.location.hostname) ? createClient() : null;
    if (!db) return;
    // When it can't be told, leaving a look out does less harm than counting the gallery's own.
    const visitor = whoIsLooking().catch(() => null);
    const count = viewCounter(async (id) => {
      await db.from("art_views").insert({ artwork_id: id, viewer_key: viewerKey() });
    });
    const timer = lookTimer(saveLook);
    const look = async (slug: string | null) => {
      timer.close();
      const work = works.find((each) => each.slug === slug);
      const looking = await visitor;
      if (!work || !looking || looking.isAdmin) return;
      count(work, looking.id);
      const isStillOpen = useGallery.getState().slug === slug;
      if (isStillOpen && !work.isCopy && looking.id !== work.artistId) timer.open(work.id);
    };
    const onVisibility = () => (document.hidden ? timer.pause() : timer.resume());

    look(useGallery.getState().slug);
    const stop = useGallery.subscribe((state, previous) => {
      if (state.slug !== previous.slug) look(state.slug);
    });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", timer.close);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", timer.close);
      timer.close();
    };
  }, [works]);
}
