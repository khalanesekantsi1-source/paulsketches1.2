"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useGallery } from "@/lib/gallery/store";

const RESTORE_WITHIN_MS = 4000;

/** Phones can take the graphics away from a page. Three brings them back once; after that, say so. */
export function ContextGuard() {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let losses = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { setBroken } = useGallery.getState();
    const lost = (event: Event) => {
      event.preventDefault();
      losses++;
      if (losses > 1) setBroken();
      else timer = setTimeout(setBroken, RESTORE_WITHIN_MS);
    };
    const restored = () => {
      clearTimeout(timer);
      invalidate();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [canvas, invalidate]);

  return null;
}
