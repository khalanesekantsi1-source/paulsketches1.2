"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AFRICA, drawnShare, LESOTHO_ON_MAP } from "@/lib/gallery/africa";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";

const FADE_MS = 700;
/** The finished map is seen for a moment, with Lesotho marked. */
const FINISHED_MS = 650;
const OFFER_SKIP_MS = 7000;

/** Rising charcoal dust: where it starts across the page (%), its size (px), how long it takes and when it began (s). */
const DUST = [
  [6, 3, 15, 2], [13, 2, 19, 11], [21, 4, 17, 6], [28, 2, 13, 9], [35, 3, 21, 15], [43, 2, 16, 4], [50, 3, 18, 13],
  [57, 2, 14, 1], [64, 4, 20, 8], [71, 2, 15, 12], [78, 3, 19, 3], [85, 2, 17, 14], [91, 3, 14, 7], [96, 2, 20, 17],
];

/** Pen pressure along the line, 0 to 1. */
const pressure = (i: number) => (Math.sin(i * 0.9) + Math.sin(i * 2.3 + 1) + 2) / 4;
/** A hand's wobble, the same each time so that a redrawn line lands where it was. */
const wobble = (i: number) => ((Math.sin(i * 127.1) * 43758.5453) % 1) * 1.5;

const STEPS = AFRICA.outlines.map((outline) => outline.length / 2 - 1);
const ALL_STEPS = STEPS.reduce((a, b) => a + b, 0);

/** Draws the outline in charcoal, picking up where the pen last stopped. */
class Pen {
  private at = 0;
  private context: CanvasRenderingContext2D;
  private scale = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d")!;
    this.fit();
  }

  fit() {
    const { canvas, context, at } = this;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    this.scale = canvas.clientHeight / AFRICA.height;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = context.lineJoin = "round";
    this.at = 0;
    this.drawTo(at);
  }

  /** `at` counts steps along the outlines, so a part of a step is a part of its line. */
  drawTo(at: number) {
    for (let step = Math.floor(this.at); step < at; step++) this.line(step, Math.max(0, this.at - step), Math.min(1, at - step));
    this.at = Math.max(this.at, at);
  }

  private line(step: number, from: number, to: number) {
    const { context, scale } = this;
    let i = step, outline = 0;
    while (i >= STEPS[outline]) i -= STEPS[outline++];
    if (outline >= STEPS.length) return;
    const points = AFRICA.outlines[outline];
    for (const pass of [0, 1]) {
      const point = (n: number) => [0, 1].map((axis) => points[n * 2 + axis] * scale + (pass ? wobble(n * 2 + axis) : 0));
      const [x0, y0] = point(i), [x1, y1] = point(i + 1);
      context.strokeStyle = `rgba(30, 25, 20, ${pass ? 0.22 : 0.4})`;
      context.lineWidth = pass ? 1 + pressure(i + 7) * 1.6 : 1.4 + pressure(i) * 2.6;
      context.beginPath();
      context.moveTo(x0 + (x1 - x0) * from, y0 + (y1 - y0) * from);
      context.lineTo(x0 + (x1 - x0) * to, y0 + (y1 - y0) * to);
      context.stroke();
    }
  }
}

const lesotho = LESOTHO_ON_MAP.reduce((path, value, i) => path + (i % 2 ? "," : i ? "L" : "M") + value.toFixed(1), "") + "Z";

/**
 * Covers the page while the gallery loads, drawing Africa in charcoal as it arrives, and marks Lesotho when it is done.
 * It is part of the first page sent, so nothing is seen before it.
 */
export function Loader({ inGallery }: { inGallery: boolean }) {
  const revealed = useGallery((state) => state.revealed);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const [finished, setFinished] = useState(false);
  const [percent, setPercent] = useState(0);
  const [offerSkip, setOfferSkip] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (revealed) {
      const timer = setTimeout(() => setGone(true), FADE_MS);
      return () => clearTimeout(timer);
    }
    const pen = new Pen(canvas.current!);
    const started = performance.now();
    let share = 0, last = started, frame = 0, done: ReturnType<typeof setTimeout> | undefined;
    const draw = (now: number) => {
      const { progress, ready } = useGallery.getState();
      const aim = drawnShare((now - started) / 1000, progress, ready);
      share += (aim - share) * (1 - Math.exp(-(now - last) / 160));
      last = now;
      if (aim === 1 && share > 0.995) share = 1;
      pen.drawTo(share * ALL_STEPS);
      setPercent(Math.round(share * 20) * 5);
      if (share < 1) {
        frame = requestAnimationFrame(draw);
        return;
      }
      setFinished(true);
      done = setTimeout(() => useGallery.getState().setRevealed(true), FINISHED_MS);
    };
    frame = requestAnimationFrame(draw);
    const skip = setTimeout(() => setOfferSkip(true), OFFER_SKIP_MS);
    const fit = () => pen.fit();
    window.addEventListener("resize", fit);
    // The page underneath stays where it is.
    const stay = (event: Event) => event.preventDefault();
    const covering = cover.current!;
    covering.addEventListener("wheel", stay, { passive: false });
    covering.addEventListener("touchmove", stay, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(skip);
      clearTimeout(done);
      window.removeEventListener("resize", fit);
      covering.removeEventListener("wheel", stay);
      covering.removeEventListener("touchmove", stay);
    };
  }, [revealed]);

  if (gone) return null;
  return (
    <div
      ref={cover}
      data-loader
      data-crossfade
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-paper transition-opacity duration-700 ease-out",
        revealed && "pointer-events-none opacity-0",
      )}
    >
      <noscript>
        <style>{"[data-loader]{display:none}"}</style>
      </noscript>
      <div aria-hidden="true" className="absolute inset-0 motion-reduce:hidden">
        {DUST.map(([left, size, seconds, began]) => (
          <span
            key={left}
            className="absolute top-full animate-dust rounded-full bg-ink/20"
            style={{ left: `${left}%`, width: size, height: size, animationDuration: `${seconds}s`, animationDelay: `-${began}s` }}
          />
        ))}
      </div>
      <div
        role="progressbar"
        aria-label="Opening the gallery"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="@container relative aspect-956/1000 h-[min(68svh,92vw)] max-h-[44rem]"
      >
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
        <svg aria-hidden="true" viewBox={`0 0 ${AFRICA.width} ${AFRICA.height}`} className="absolute inset-0 size-full">
          <path
            d={lesotho}
            data-crossfade
            className={cn("fill-ochre transition-opacity duration-500", finished || revealed ? "opacity-100" : "opacity-0")}
          />
        </svg>
        <p aria-hidden="true" className="absolute top-[23%] left-[39.5%] -translate-x-1/2 font-heading text-[11.6cqw] leading-none tracking-tight whitespace-nowrap">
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
      {offerSkip && !finished && !revealed && (
        <div className="absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3 px-5 text-center">
          <p className="text-sm text-muted-foreground">The gallery is still on its way.</p>
          {inGallery ? (
            <Link href="/discover" className={buttonVariants({ variant: "outline", size: "lg" })}>Browse the collection instead</Link>
          ) : (
            <Button variant="outline" size="lg" onClick={() => useGallery.getState().setRevealed(true)}>Go to the page now</Button>
          )}
        </div>
      )}
    </div>
  );
}
