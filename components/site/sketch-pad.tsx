"use client";

import { Eraser, Pencil, Trash2 } from "lucide-react";
import { useImperativeHandle, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const WIDTH = 720;
const HEIGHT = 540;
const PAPER = "#f7f3ea";

export type Sketch = {
  /** The drawing as a picture, or null when nothing has been drawn. */
  picture(): Promise<Blob | null>;
  clear(): void;
};

/** A sheet of paper to draw on in charcoal. */
export function SketchPad({ ref }: { ref: React.Ref<Sketch> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [rubbing, setRubbing] = useState(false);
  const [drawn, setDrawn] = useState(false);

  const paper = () => {
    const context = canvas.current?.getContext("2d");
    if (!context) return null;
    if (!drawn && !last.current) {
      context.fillStyle = PAPER;
      context.fillRect(0, 0, WIDTH, HEIGHT);
    }
    return context;
  };
  const clear = () => {
    last.current = null;
    setDrawn(false);
    canvas.current?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT);
  };
  useImperativeHandle(ref, () => ({
    clear,
    picture: () => new Promise((resolve) => (drawn && canvas.current ? canvas.current.toBlob(resolve, "image/png") : resolve(null))),
  }));

  const stroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const from = last.current;
    const context = paper();
    if (!from || !context) return;
    const box = event.currentTarget.getBoundingClientRect();
    const to = { x: ((event.clientX - box.left) / box.width) * WIDTH, y: ((event.clientY - box.top) / box.height) * HEIGHT };
    const size = rubbing ? 34 : event.pointerType === "pen" ? 2 + event.pressure * 8 : 5;
    const marks = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 1.5));
    context.fillStyle = rubbing ? PAPER : "#262320";
    for (let i = 1; i <= marks; i++) {
      const x = from.x + ((to.x - from.x) * i) / marks, y = from.y + ((to.y - from.y) * i) / marks;
      if (rubbing) {
        context.beginPath();
        context.arc(x, y, size / 2, 0, Math.PI * 2);
        context.fill();
        continue;
      }
      // Charcoal catches the paper unevenly.
      for (let grain = 0; grain < 7; grain++) {
        context.globalAlpha = 0.16 + Math.random() * 0.3;
        context.fillRect(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, 1.6, 1.6);
      }
      context.globalAlpha = 1;
    }
    last.current = to;
  };

  return (
    <div>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label="Sketch pad. Draw with a finger, pen or mouse."
        className="aspect-4/3 w-full cursor-crosshair touch-none rounded-lg border bg-[#f7f3ea]"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          paper();
          event.currentTarget.setPointerCapture(event.pointerId);
          const box = event.currentTarget.getBoundingClientRect();
          last.current = {
            x: ((event.clientX - box.left) / box.width) * WIDTH - 0.5,
            y: ((event.clientY - box.top) / box.height) * HEIGHT,
          };
          stroke(event);
          if (!rubbing) setDrawn(true);
        }}
        onPointerMove={stroke}
        onPointerUp={() => { last.current = null; }}
        onPointerCancel={() => { last.current = null; }}
      />
      <div className="mt-2 flex gap-2">
        <Button type="button" variant={rubbing ? "ghost" : "secondary"} aria-pressed={!rubbing} className="h-11" onClick={() => setRubbing(false)}>
          <Pencil data-icon="inline-start" />
          Charcoal
        </Button>
        <Button type="button" variant={rubbing ? "secondary" : "ghost"} aria-pressed={rubbing} className="h-11" onClick={() => setRubbing(true)}>
          <Eraser data-icon="inline-start" />
          Eraser
        </Button>
        <Button type="button" variant="ghost" className="ml-auto h-11" disabled={!drawn} onClick={clear}>
          <Trash2 data-icon="inline-start" />
          Clear
        </Button>
      </div>
    </div>
  );
}
