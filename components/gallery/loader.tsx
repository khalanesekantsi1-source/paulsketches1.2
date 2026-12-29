"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { flight, type Quad } from "@/lib/gallery/quad";
import { restingPlace } from "@/lib/gallery/rest";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";
import { runSketch, type SketchSize } from "./sketch";
import type { SketchOrder } from "./sketch.worker";

const FADE_MS = 700;
/** The finished map is seen for a moment, with Lesotho coloured in. */
const FINISHED_MS = 350;
const FLIGHT_MS = 1300;
const LANDED_MS = 350;
const FLIGHT_STEPS = 40;
/** The drawing is only a drawing: if it stalls, the gallery opens without it. */
const LONGEST_FINISH_MS = 4000;
const OFFER_SKIP_MS = 7000;

/** Rising charcoal dust: where it starts across the page (%), its size (px), how long it takes and when it began (s). */
const DUST = [
  [6, 3, 15, 2], [13, 2, 19, 11], [21, 4, 17, 6], [28, 2, 13, 9], [35, 3, 21, 15], [43, 2, 16, 4], [50, 3, 18, 13],
  [57, 2, 14, 1], [64, 4, 20, 8], [71, 2, 15, 12], [78, 3, 19, 3], [85, 2, 17, 14], [91, 3, 14, 7], [96, 2, 20, 17],
];

type Drawing = { ready: () => void; resize: (size: SketchSize) => void; stop: () => void };

/** Draws in a thread of its own, where the browser can, so nothing the page does makes the pen stop. */
function startDrawing(holder: HTMLElement, onDone: () => void): Drawing & { size: () => SketchSize } {
  const size = (): SketchSize => ({ width: holder.clientWidth, height: holder.clientHeight, ratio: Math.min(devicePixelRatio, 2) });
  const add = () => {
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    holder.prepend(canvas);
    return canvas;
  };
  let canvas = add();
  const here = (): Drawing => runSketch(canvas, size(), onDone);
  const leave = () => canvas.remove();

  if (typeof Worker === "undefined" || !canvas.transferControlToOffscreen) {
    const drawing = here();
    return { ...drawing, size, stop: () => { drawing.stop(); leave(); } };
  }
  let drawing: Drawing | null = null;
  let isReady = false;
  const worker = new Worker(new URL("./sketch.worker.ts", import.meta.url), { type: "module" });
  const order = (message: SketchOrder, moved: Transferable[] = []) => worker.postMessage(message, moved);
  worker.onmessage = onDone;
  worker.onerror = () => {
    worker.terminate();
    leave();
    canvas = add();
    drawing = here();
    if (isReady) drawing.ready();
  };
  const offscreen = canvas.transferControlToOffscreen();
  order({ canvas: offscreen, size: size() }, [offscreen]);
  return {
    size,
    ready: () => {
      isReady = true;
      if (drawing) drawing.ready();
      else order({ ready: true });
    },
    resize: (to) => (drawing ? drawing.resize(to) : order({ resize: to })),
    stop: () => {
      worker.terminate();
      drawing?.stop();
      leave();
    },
  };
}

/**
 * Covers the page while the gallery loads, drawing Lesotho in charcoal, and colours it in when it is done. On the landing
 * page the drawing then goes to its place on the wall. It is part of the first page sent, so nothing is seen before it.
 * A visitor who won't wait gets the page, and the drawing carries on where the gallery will be.
 */
export function Loader({ inGallery }: { inGallery: boolean }) {
  const revealed = useGallery((state) => state.revealed);
  const resting = useGallery((state) => state.resting);
  const percent = useGallery((state) => (state.ready ? 100 : Math.floor(state.progress * 18) * 5));
  const cover = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const [offerSkip, setOfferSkip] = useState(false);
  const [flying, setFlying] = useState(false);
  const [place, setPlace] = useState<ReturnType<typeof restingPlace> | null>(null);
  /** The page has come up over it. */
  const [behind, setBehind] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const drawn = map.current!;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, act: () => void) => timers.push(setTimeout(act, ms));

    let finished = false;
    const reveal = () => {
      const { revealed, resting, setRevealed, stopResting } = useGallery.getState();
      if (!revealed) setRevealed(true);
      if (resting) stopResting();
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      after(FINISHED_MS, reveal);
    };
    const drawing = startDrawing(drawn, finish);

    /** Where the page itself puts the drawing, wherever it is seen. */
    const own = () => ({ x: drawn.offsetLeft, y: drawn.offsetTop, width: drawn.offsetWidth, height: drawn.offsetHeight });
    const settle = () => {
      const heading = document.querySelector("h1");
      if (!heading) return;
      // The words themselves: their boxes are wider.
      const words = [...heading.parentElement!.children].map((line) => {
        const range = document.createRange();
        range.selectNodeContents(line);
        return range.getBoundingClientRect().right;
      });
      const { clientWidth: width, clientHeight: height } = cover.current!;
      const to = restingPlace({ width, height }, { right: Math.max(...words), top: heading.getBoundingClientRect().top + window.scrollY });
      const from = own();
      drawn.style.transform = `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.size / from.width})`;
      setPlace(to);
    };

    const leave = () => {
      const { landmarks, ready, stage, setMuralUp } = useGallery.getState();
      const flies = ready && stage === "landing" && landmarks?.mural && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!flies || !landmarks.mural) {
        setMuralUp(true);
        after(FADE_MS, () => setGone(true));
        return;
      }
      setFlying(true);
      const { left, top, right, bottom } = drawn.getBoundingClientRect();
      const box: Quad = [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
      drawn.animate(
        flight(box, landmarks.mural, FLIGHT_STEPS, own()).map((matrix) => ({ transform: `matrix3d(${matrix.map((n) => n.toFixed(9)).join()})` })),
        { duration: FLIGHT_MS, fill: "forwards" },
      ).onfinish = () => {
        setMuralUp(true);
        // One fades into the other, which hangs in exactly the same place.
        drawn.animate({ opacity: [1, 1, 0] }, { duration: LANDED_MS * 2, fill: "forwards" }).onfinish = () => setGone(true);
      };
    };

    type Seen = { ready: boolean; revealed: boolean; resting: boolean };
    const act = (state: Seen, before?: Seen) => {
      if (state.ready && !before?.ready) {
        drawing.ready();
        after(LONGEST_FINISH_MS, reveal);
      }
      if (state.revealed && state.resting && !before?.resting) {
        settle();
        after(FADE_MS, () => setBehind(true));
      }
      if (state.revealed && !state.resting && (!before?.revealed || before.resting)) leave();
    };
    act(useGallery.getState());
    const unsubscribe = useGallery.subscribe(act);
    after(OFFER_SKIP_MS, () => setOfferSkip(true));

    const resize = () => {
      drawing.resize(drawing.size());
      if (useGallery.getState().resting) settle();
    };
    window.addEventListener("resize", resize);
    // The page underneath stays where it is.
    const stay = (event: Event) => event.preventDefault();
    const covering = cover.current!;
    covering.addEventListener("wheel", stay, { passive: false });
    covering.addEventListener("touchmove", stay, { passive: false });
    return () => {
      unsubscribe();
      timers.forEach(clearTimeout);
      drawing.stop();
      window.removeEventListener("resize", resize);
      covering.removeEventListener("wheel", stay);
      covering.removeEventListener("touchmove", stay);
    };
  }, []);

  if (gone) return null;
  return (
    <div
      ref={cover}
      data-loader
      className={cn("fixed inset-0 flex items-center justify-center overflow-hidden", behind ? "z-0" : "z-50", revealed && "pointer-events-none")}
    >
      <noscript>
        <style>{"[data-loader]{display:none}"}</style>
      </noscript>
      <div
        aria-hidden="true"
        hidden={behind}
        data-crossfade
        className={cn("absolute inset-0 bg-paper transition-opacity duration-700 ease-out", revealed && "opacity-0")}
      >
        <div className="absolute inset-0 motion-reduce:hidden">
          {DUST.map(([left, size, seconds, began]) => (
            <span
              key={left}
              className="absolute top-full animate-dust rounded-full bg-ink/20"
              style={{ left: `${left}%`, width: size, height: size, animationDuration: `${seconds}s`, animationDelay: `-${began}s` }}
            />
          ))}
        </div>
      </div>
      <div
        ref={map}
        role="progressbar"
        aria-label="Opening the gallery"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        data-crossfade
        className={cn(
          "@container relative aspect-square h-[min(68svh,92vw)] max-h-[44rem] origin-top-left transition-[opacity,transform] duration-700 ease-out will-change-transform motion-reduce:transition-opacity",
          revealed && !resting && !flying && "opacity-0",
        )}
      >
        <p aria-hidden="true" className="absolute top-[40%] left-[47.5%] -translate-x-1/2 font-heading text-[12cqw] leading-none tracking-tight whitespace-nowrap">
          {[..."Paulssketches"].map((letter, i) => (
            <span
              key={i}
              className={cn("inline-block animate-letter", i > 4 && "italic text-ochre-deep")}
              style={{ animationDelay: `${0.15 + i * 0.07}s` }}
            >
              {letter}
            </span>
          ))}
        </p>
      </div>
      {place && (
        <p
          data-crossfade
          className={cn("absolute mt-3 animate-guide-step text-center text-sm text-muted-foreground transition-opacity duration-300", !resting && "opacity-0")}
          style={{ left: place.x, top: place.y + place.size, width: place.size }}
        >
          The gallery is opening here
        </p>
      )}
      {offerSkip && !revealed && percent < 100 && (
        <div className="absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3 px-5 text-center">
          <p className="text-sm text-muted-foreground">The gallery is still on its way.</p>
          {inGallery ? (
            <Link href="/discover" className={buttonVariants({ variant: "outline", size: "lg" })}>Browse the collection instead</Link>
          ) : (
            <Button variant="outline" size="lg" onClick={() => useGallery.getState().rest()}>Go to the page now</Button>
          )}
        </div>
      )}
    </div>
  );
}
