"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/** How far down the opening view the page is scrolled before the header needs a background. */
const SHOW_AFTER = 0.3;

function watch(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}
const isPastOpening = () => window.scrollY > window.innerHeight * SHOW_AFTER;

/** The header's paper background. Over the gallery entrance it stays clear, so the two read as one picture. */
export function HeaderSurface({ overEntrance }: { overEntrance: boolean }) {
  const pastOpening = useSyncExternalStore(watch, isPastOpening, () => false);
  return (
    <div
      aria-hidden="true"
      data-crossfade
      className={cn(
        "absolute inset-0 -z-10 border-b bg-paper/90 backdrop-blur-md transition-opacity duration-500 supports-[backdrop-filter]:bg-paper/80",
        overEntrance && !pastOpening && "opacity-0",
      )}
    />
  );
}
