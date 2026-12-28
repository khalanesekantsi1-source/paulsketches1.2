"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

const SLOW_SECONDS = 1 / 34;
const FRAMES = 45;
const LEAST = 0.75;

/** Draws fewer pixels when the device can't keep up while moving. */
export function Resolution() {
  const dpr = useThree((state) => state.viewport.dpr);
  const setDpr = useThree((state) => state.setDpr);
  const seen = useRef({ frames: 0, seconds: 0 });
  useFrame((_, delta) => {
    // Drawing stops when nothing moves, so a long gap says nothing about speed.
    if (delta > 0.25 || document.hidden) {
      seen.current = { frames: 0, seconds: 0 };
      return;
    }
    seen.current.frames++;
    seen.current.seconds += delta;
    if (seen.current.frames < FRAMES) return;
    const slow = seen.current.seconds / FRAMES > SLOW_SECONDS;
    seen.current = { frames: 0, seconds: 0 };
    if (slow && dpr > LEAST) setDpr(Math.max(LEAST, dpr * 0.8));
  });
  return null;
}
