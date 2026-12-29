"use client";

import { useEffect, useRef } from "react";
import { listenForNotes, noteFlight } from "@/lib/gallery/notes";
import { useGallery } from "@/lib/gallery/store";
import { loudness } from "./music";

const LISTEN_EVERY_MS = 100;
const LASTS_MS = 9000;
const NOTES = ["quaver", "beamed", "crotchet", "beamed", "quaver"] as const;

const SHAPES = {
  crotchet: { heads: [[-3, 14]], lines: "M2.9 12.4C2.5 2 3.2 -8 2.8 -18.4", beam: "" },
  quaver: { heads: [[-3, 14]], lines: "M2.9 12.4C2.5 2 3.2 -8 2.8 -18.4C4 -10.6 10.8 -8.2 12.2 -1.2C12.6 1.4 11.5 3.6 9.6 5.2", beam: "" },
  beamed: { heads: [[-9, 14], [11, 10]], lines: "M-3.3 12.4C-3.7 3 -3.1 -6 -3.4 -15M16.7 8.2C16.3 0 17 -10 16.6 -19", beam: "M-3.6 -14.6C3 -15.6 10 -17.6 16.9 -18.6" },
};

function Drawn({ heads, lines, beam }: (typeof SHAPES)[keyof typeof SHAPES]) {
  return (
    <>
      {heads.map(([x, y]) => (
        <ellipse key={x} cx={x} cy={y} rx="6.1" ry="4.4" transform={`rotate(-22 ${x} ${y})`} fill="currentColor" />
      ))}
      <path d={lines} />
      <path d={beam} strokeWidth="4.8" />
    </>
  );
}

/** Two drawings of one note, shown by turns, so the pencil line looks alive. The pale edge keeps it clear of dark doors. */
function PencilNote({ kind }: { kind: keyof typeof SHAPES }) {
  const shape = SHAPES[kind];
  return (
    <svg viewBox="-24 -28 48 56" className="block h-14 w-12 overflow-visible" fill="none" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="var(--paper)" color="var(--paper)" strokeWidth="6.5" opacity="0.85">
        {shape.heads.map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="6.1" ry="4.4" transform={`rotate(-22 ${x} ${y})`} />)}
        <path d={shape.lines} />
        <path d={shape.beam} strokeWidth="9" />
      </g>
      <g stroke="currentColor" className="animate-pencil motion-reduce:animate-none"><Drawn {...shape} /></g>
      <g stroke="currentColor" className="animate-pencil [animation-delay:-0.16s] motion-reduce:hidden" transform="rotate(2.5) translate(0.4 -0.5)"><Drawn {...shape} /></g>
    </svg>
  );
}

const SLOTS = 14;

/** Music drifting out of the entrance on the landing page, for as long as some can be heard. */
export function DoorNotes() {
  const door = useGallery((state) => state.landmarks?.door);
  const playing = useGallery((state) => state.music && state.ready && state.stage === "landing");
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  const count = useRef(0);

  useEffect(() => {
    if (!door || !playing) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isPlayed = listenForNotes();
    const timer = setInterval(() => {
      if (!isPlayed(loudness(), performance.now())) return;
      const n = count.current++;
      const path = noteFlight(door, document.documentElement.clientWidth, n);
      const place = ({ x, y, scale, turn }: (typeof path)[number]) =>
        `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(3)}rad) scale(${scale.toFixed(3)})`;
      // Without movement, each only appears and fades where it would have been.
      const rest = path[Math.round(path.length * 0.7)];
      slots.current[n % SLOTS]?.animate(
        path.map((step) => ({ transform: place(still ? rest : step), opacity: step.opacity })),
        { duration: LASTS_MS },
      );
    }, LISTEN_EVERY_MS);
    return () => clearInterval(timer);
  }, [door, playing]);

  return (
    <div aria-hidden="true" data-notes className="pointer-events-none fixed inset-0 overflow-hidden">
      {Array.from({ length: SLOTS }, (_, i) => (
        <div
          key={i}
          ref={(slot) => { slots.current[i] = slot; }}
          className={`absolute -top-7 -left-6 opacity-0 ${i % 3 === 1 ? "text-ochre" : "text-foreground"}`}
        >
          <PencilNote kind={NOTES[i % NOTES.length]} />
        </div>
      ))}
    </div>
  );
}
