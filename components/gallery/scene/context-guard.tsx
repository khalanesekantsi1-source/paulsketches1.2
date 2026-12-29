"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/**
 * Phones can take the graphics away from a page, mostly while it is in the background and sometimes without a word.
 * Says so, once, when the page is wanted again.
 */
export function ContextGuard({ onLost }: { onLost: () => void }) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const canvas = gl.domElement;
    // The browser may have given them back since, but without anything that was in them.
    let lost = false;
    const stop = () => {
      canvas.removeEventListener("webglcontextlost", onLoss);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
    const check = () => {
      if (document.hidden) return;
      if (lost || gl.getContext().isContextLost()) {
        stop();
        onLost();
      } else {
        // What was on screen may have been dropped, and nothing is drawn again until something moves.
        invalidate();
      }
    };
    const onLoss = () => {
      lost = true;
      check();
    };
    canvas.addEventListener("webglcontextlost", onLoss);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return stop;
  }, [gl, invalidate, onLost]);
  return null;
}
