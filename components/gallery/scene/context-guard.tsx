"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/** Phones can take the graphics away from a page, mostly while it is in the background. Says so once it is wanted again. */
export function ContextGuard({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const whenSeen = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", whenSeen);
      onLost();
    };
    const lost = () => {
      document.addEventListener("visibilitychange", whenSeen);
      whenSeen();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", whenSeen);
    };
  }, [canvas, onLost]);
  return null;
}
