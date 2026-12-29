"use client";

import { useEffect, useRef, useState } from "react";
import { DOUBLE_TAP_MS } from "@/lib/gallery/motion";
import { useGallery } from "@/lib/gallery/store";
import { DoubleTapHand } from "./gestures";

/** The hand waits until the doors have opened. */
const APPEARS_AFTER_MS = 2600;

/**
 * Lies over the entrance on the landing page. Two quick taps go in, and a hand shows how. It is only a shortcut: the
 * "Enter the gallery" link beside it does the same for everyone.
 */
export function DoorInvite({ onEnter }: { onEnter: () => void }) {
  const door = useGallery((state) => state.landmarks?.door);
  const revealed = useGallery((state) => state.revealed && state.ready && !state.resting);
  const [shown, setShown] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setShown(true), APPEARS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [revealed]);

  if (!door || !revealed) return null;
  const left = Math.max(door[0].x, door[3].x), top = Math.max(door[0].y, door[1].y);
  const right = Math.min(door[1].x, door[2].x), foot = Math.min(door[2].y, door[3].y);

  return (
    <div
      aria-hidden="true"
      data-door
      className="fixed cursor-pointer touch-manipulation select-none"
      style={{ left, top, width: right - left, height: foot - top }}
      onClick={(event) => {
        if (event.timeStamp - last.current < DOUBLE_TAP_MS) onEnter();
        last.current = event.timeStamp;
      }}
    >
      {/* On the smallest phones the heading lies over the entrance, and there is no room for both. */}
      {shown && (
        <div className="absolute inset-x-0 bottom-[14%] flex animate-invite [@media(max-height:600px)_and_(orientation:portrait)]:hidden flex-col items-center gap-2">
          <DoubleTapHand className="size-20 drop-shadow-md md:size-24" />
          <span className="rounded-full bg-card/95 px-3.5 py-1.5 text-center text-sm whitespace-nowrap text-foreground shadow-sm">
            <span className="pointer-fine:hidden">Double-tap to walk in</span>
            <span className="hidden pointer-fine:inline">Double-click to walk in</span>
          </span>
        </div>
      )}
    </div>
  );
}
