import { AFRICA, drawnAt, LESOTHO_ON_MAP, type Drawn } from "@/lib/gallery/africa";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Line = [x0: number, y0: number, x1: number, y1: number];

const OCHRE = "#a77b42";
/** Each pass of shading: its slope, the gap between lines on the map, and how dark. */
const PASSES = [
  { angle: -0.9, gap: 15, ink: 0.17 },
  { angle: -0.35, gap: 19, ink: 0.13 },
];

/** Pen pressure along the line, 0 to 1. */
const pressure = (i: number) => (Math.sin(i * 0.9) + Math.sin(i * 2.3 + 1) + 2) / 4;
/** A hand's wobble, the same each time so that a redrawn line lands where it was. */
const wobble = (i: number) => ((Math.sin(i * 127.1) * 43758.5453) % 1) * 1.5;

const STEPS = AFRICA.outlines.map((outline) => outline.length / 2 - 1);
const ALL_STEPS = STEPS.reduce((a, b) => a + b, 0);

/** Lines across the inside of the map, in the order a hand would shade it. */
function hatch({ angle, gap }: (typeof PASSES)[number]): Line[] {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const lines: Line[] = [];
  const turned = AFRICA.outlines.map((outline) => {
    const points: [number, number][] = [];
    for (let i = 0; i < outline.length; i += 2)
      points.push([outline[i] * cos + outline[i + 1] * sin, outline[i + 1] * cos - outline[i] * sin]);
    return points;
  });
  const across = turned.flat().map(([, v]) => v);
  let there = true;
  for (let v = Math.min(...across) + gap; v < Math.max(...across); v += gap) {
    const row = v + wobble(v) * 2;
    const crossings = turned
      .flatMap((points) => points.flatMap(([u1, v1], i) => {
        const [u2, v2] = points[(i + 1) % points.length];
        return v1 > row !== v2 > row ? [u1 + ((row - v1) / (v2 - v1)) * (u2 - u1)] : [];
      }))
      .sort((a, b) => a - b);
    const spans: Line[] = [];
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const from = crossings[i] + 5 + Math.abs(wobble(v + i)) * 4, to = crossings[i + 1] - 5 - Math.abs(wobble(v - i)) * 6;
      if (to - from < 10) continue;
      const slant = wobble(v * 3 + i) * 3;
      spans.push([from * cos - row * sin, row * cos + from * sin, to * cos - (row + slant) * sin, (row + slant) * cos + to * sin]);
    }
    if (!there) spans.reverse().forEach((line) => line.push(...(line.splice(0, 2) as [number, number])));
    there = !there;
    lines.push(...spans);
  }
  return lines;
}

let shading: { line: Line; ink: number }[] | undefined;
const shadingLines = () => (shading ??= PASSES.flatMap((pass) => hatch(pass).map((line) => ({ line, ink: pass.ink }))));

/** Draws the map in charcoal, picking up where the pen last stopped. */
export class Sketch {
  private outlined = 0;
  private shaded = 0;

  constructor(private context: Context, private scale: number) {
    context.lineCap = context.lineJoin = "round";
  }

  draw({ outline, shading, lesotho }: Drawn) {
    this.outlineTo(outline * ALL_STEPS);
    if (shading > 0) this.shadeTo(shading * shadingLines().length);
    if (lesotho > 0) this.mark(lesotho);
  }

  private outlineTo(at: number) {
    for (let step = Math.floor(this.outlined); step < at; step++)
      this.outlineStep(step, Math.max(0, this.outlined - step), Math.min(1, at - step));
    this.outlined = Math.max(this.outlined, at);
  }

  private outlineStep(step: number, from: number, to: number) {
    let i = step, outline = 0;
    while (i >= STEPS[outline]) i -= STEPS[outline++];
    if (outline >= STEPS.length) return;
    const points = AFRICA.outlines[outline];
    for (const pass of [0, 1]) {
      const at = (n: number) => points[n] * this.scale + (pass ? wobble(n) : 0);
      const line: Line = [at(i * 2), at(i * 2 + 1), at(i * 2 + 2), at(i * 2 + 3)];
      this.stroke(line, from, to, pass ? 0.22 : 0.4, pass ? 1 + pressure(i + 7) * 1.6 : 1.4 + pressure(i) * 2.6);
    }
  }

  private shadeTo(at: number) {
    const lines = shadingLines();
    for (let i = Math.floor(this.shaded); i < Math.min(at, lines.length); i++) {
      const { line, ink } = lines[i];
      const scaled = line.map((v) => v * this.scale) as Line;
      this.stroke(scaled, Math.max(0, this.shaded - i), Math.min(1, at - i), ink * (0.7 + pressure(i) * 0.6), 1 + pressure(i + 3) * 1.4);
    }
    this.shaded = Math.max(this.shaded, at);
  }

  private stroke([x0, y0, x1, y1]: Line, from: number, to: number, ink: number, width: number) {
    const { context } = this;
    context.strokeStyle = `rgba(30, 25, 20, ${ink})`;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x0 + (x1 - x0) * from, y0 + (y1 - y0) * from);
    context.lineTo(x0 + (x1 - x0) * to, y0 + (y1 - y0) * to);
    context.stroke();
  }

  /** Fills in Lesotho, growing from its middle. */
  private mark(size: number) {
    const { context, scale } = this;
    const half = LESOTHO_ON_MAP.length / 2;
    const middle = [0, 1].map((axis) => LESOTHO_ON_MAP.filter((_, i) => i % 2 === axis).reduce((a, b) => a + b, 0) / half);
    const grown = size * (2 - size);
    context.fillStyle = OCHRE;
    context.beginPath();
    for (let i = 0; i < LESOTHO_ON_MAP.length; i += 2) {
      const [x, y] = [0, 1].map((axis) => (middle[axis] + (LESOTHO_ON_MAP[i + axis] - middle[axis]) * grown) * scale);
      if (i) context.lineTo(x, y);
      else context.moveTo(x, y);
    }
    context.fill();
  }
}

export type SketchSize = { width: number; height: number; ratio: number };

/** Keeps drawing until it is told the gallery is ready, then finishes. Runs in the page or, better, away from it. */
export function runSketch(canvas: HTMLCanvasElement | OffscreenCanvas, size: SketchSize, onDone: () => void) {
  const context = canvas.getContext("2d") as Context;
  let sketch: Sketch;
  let started: number | null = null, readyAt: number | null = null;
  let seconds = 0, frame = 0;

  const resize = ({ width, height, ratio }: SketchSize) => {
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    sketch = new Sketch(context, height / AFRICA.height);
    sketch.draw(drawnAt(seconds, readyAt));
  };
  const draw = (now: number) => {
    started ??= now;
    seconds = (now - started) / 1000;
    const drawn = drawnAt(seconds, readyAt);
    sketch.draw(drawn);
    if (drawn.lesotho === 1) onDone();
    else frame = requestAnimationFrame(draw);
  };
  resize(size);
  frame = requestAnimationFrame(draw);
  return {
    resize,
    ready: () => {
      readyAt ??= seconds;
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
