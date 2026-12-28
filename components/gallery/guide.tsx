"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LESSONS, nextLesson, type Lesson } from "@/lib/gallery/guide";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";
import { LessonPicture } from "./gestures";

const SEEN = "gallery-guide";
const OPENS_AFTER_MS = 900;
/** A tick shows for this long before the next one. */
const PRAISE_MS = 1000;

const WORDS: Record<Lesson, { touch: string; mouse: string; more: { touch: string; mouse: string } }> = {
  look: {
    touch: "Drag to look around",
    mouse: "Drag to look around",
    more: { touch: "Move your finger across the view.", mouse: "Hold the mouse button and move." },
  },
  walk: {
    touch: "Tap the floor to walk there",
    mouse: "Click the floor to walk there",
    more: { touch: "Tap a piece to walk up to it.", mouse: "The arrow keys and the scroll wheel work too." },
  },
  through: {
    touch: "Double-tap a doorway",
    mouse: "Double-click a doorway",
    more: { touch: "You'll walk through it. The rooms are at the far end.", mouse: "You'll walk through it. The rooms are at the far end." },
  },
};

function remembered() {
  try {
    return localStorage.getItem(SEEN) === "seen";
  } catch {
    return false;
  }
}

export function closeGuide() {
  useGallery.getState().setGuide(false);
  try {
    localStorage.setItem(SEEN, "seen");
  } catch {
    // Private browsing: it shows again next time.
  }
}

function Words({ touch, mouse }: { touch: string; mouse: string }) {
  return touch === mouse ? touch : (
    <>
      <span className="pointer-fine:hidden">{touch}</span>
      <span className="hidden pointer-fine:inline">{mouse}</span>
    </>
  );
}

/** Shows how to get around, one gesture at a time, moving on as the visitor does each. Opens by itself on a first visit. */
export function Guide({ settled }: { settled: boolean }) {
  const open = useGallery((state) => state.guide);
  const next = useGallery((state) => nextLesson(state.learned));
  const [shown, setShown] = useState<Lesson>("look");
  const done = next !== shown;

  useEffect(() => {
    if (!settled || remembered()) return;
    const timer = setTimeout(() => useGallery.getState().setGuide(true), OPENS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [settled]);

  useEffect(() => {
    if (!open || next === shown) return;
    // Asked for again, it starts over at once. Otherwise the tick is seen first.
    const timer = setTimeout(() => (next ? setShown(next) : closeGuide()), next === "look" ? 0 : PRAISE_MS);
    return () => clearTimeout(timer);
  }, [open, next, shown]);

  if (!open) return null;
  const { more, ...words } = WORDS[shown];
  return (
    <section
      aria-label="How to get around"
      className="pointer-events-auto relative flex w-full max-w-md animate-guide-in items-center gap-4 rounded-xl border bg-card p-2.5 pr-12 shadow-md"
    >
      <div key={shown} className="relative shrink-0 animate-guide-step">
        <LessonPicture lesson={shown} className="h-[4.9rem] w-28" />
        {done && (
          <span className="absolute inset-0 grid animate-guide-step place-items-center rounded-lg bg-highland/90 text-paper">
            <Check className="size-8" />
          </span>
        )}
      </div>
      <div className="min-w-0">
        <div key={shown} className="animate-guide-step" aria-live="polite">
          <p className="leading-snug font-medium text-balance"><Words {...words} /></p>
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground"><Words {...more} /></p>
        </div>
        <div aria-hidden="true" className="mt-2 flex gap-1.5">
          {LESSONS.map((lesson) => (
            <span
              key={lesson}
              className={cn("h-1 w-5 rounded-full bg-border transition-colors duration-300", lesson === shown && "bg-ochre", LESSONS.indexOf(lesson) < LESSONS.indexOf(shown) && "bg-highland")}
            />
          ))}
        </div>
      </div>
      <Button variant="ghost" aria-label="Hide the guide" className="absolute top-1 right-1 size-11" onClick={closeGuide}>
        <X className="size-4" />
      </Button>
    </section>
  );
}
