"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { buildPlan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import type { GalleryWork } from "@/lib/gallery/types";
import { cn } from "@/lib/utils";

const GalleryCanvas = dynamic(() => import("./gallery-canvas"), { ssr: false });

/** True once the page has settled, so the 3D never competes with the landing page's own content. */
function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(() => setIdle(true), { timeout: 3000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(() => setIdle(true), 1000);
    return () => clearTimeout(id);
  }, []);
  return idle;
}

type GalleryShellProps = { works: GalleryWork[]; failed: boolean; children: React.ReactNode };

/** Holds the one 3D view behind both the landing page and the gallery, so moving between them never reloads it. */
export function GalleryShell({ works, children }: GalleryShellProps) {
  const inGallery = usePathname() === "/gallery";
  const idle = useIdle();
  const aspects = useGallery((state) => state.aspects);
  // The building is fixed when a visit starts, so it never changes around someone inside.
  const [hanging] = useState(works);
  const plan = useMemo(() => buildPlan(hanging, aspects), [hanging, aspects]);

  return (
    <>
      <div className={cn("fixed inset-0 z-0 bg-paper", inGallery ? "touch-none" : "pointer-events-none")}>
        {(inGallery || idle) && <GalleryCanvas plan={plan} />}
      </div>
      {children}
    </>
  );
}
