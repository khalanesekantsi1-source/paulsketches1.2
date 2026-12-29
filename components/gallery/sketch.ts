import { AFRICA, drawnAt, HERE, LESOTHO, MAP, type Drawn } from "@/lib/gallery/map";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Line = [x0: number, y0: number, x1: number, y1: number];

type Pass = { angle: number; gap: number; colour: string; ink: number; width: number };

const CHARCOAL = "30, 25, 20", OCHRE = "167, 111, 44";
/** The outline's two strokes. Solid, because where see-through ones meet they leave dark beads. */
const EDGE = ["150, 145, 138", "98, 92, 85"];
/** Each pass of shading: its slope, the gap between lines on the map, how dark and how wide. */
const SHADING: Pass[] = [
  { angle: -0.9, gap: 15, colour: CHARCOAL, ink: 0.17, width: 1 },
  { angle: -0.35, gap: 19, colour: CHARCOAL, ink: 0.13, width: 1 },
];
const COLOURING: Pass[] = [{ angle: -0.62, gap: 11, colour: OCHRE, ink: 0.3, width: 1.5 }];

/** Pen pressure along the line, 0 to 1. */
const pressure = (i: number) => (Math.sin(i * 0.9) + Math.sin(i * 2.3 + 1) + 2) / 4;
/** A hand's wobble, the same each time so that a redrawn line lands where it was. */
const wobble = (i: number) => ((Math.sin(i * 127.1) * 43758.5453) % 1) * 1.5;

type Step = { line: Line; from: number; length: number; i: number; small: boolean };

/** Every stretch of the outlines, with how far along the pen's journey it starts. */
const STEPS: Step[] = [];
let journey = 0;
for (const outline of [LESOTHO, ...AFRICA])
  for (let i = 0; i + 3 < outline.length; i += 2) {
    const line = outline.slice(i, i + 4) as Line;
    const length = Math.hypot(line[2] - line[0], line[3] - line[1]);
    STEPS.push({ line, from: journey, length, i: i / 2, small: outline !== LESOTHO });
    journey += length;
  }

/** Lines across the inside of Lesotho, in the order a hand would shade it. */
function hatch({ angle, gap }: Pass): Line[] {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const lines: Line[] = [];
  const turned: [number, number][] = [];
  for (let i = 0; i < LESOTHO.length; i += 2)
    turned.push([LESOTHO[i] * cos + LESOTHO[i + 1] * sin, LESOTHO[i + 1] * cos - LESOTHO[i] * sin]);
  const across = turned.map(([, v]) => v);
  let there = true;
  for (let v = Math.min(...across) + gap; v < Math.max(...across); v += gap) {
    const row = v + wobble(v) * 2;
    const crossings = turned
      .flatMap(([u1, v1], i) => {
        const [u2, v2] = turned[(i + 1) % turned.length];
        return v1 > row !== v2 > row ? [u1 + ((row - v1) / (v2 - v1)) * (u2 - u1)] : [];
      })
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

type Stroke = { line: Line; pass: Pass };
const strokes: { shading?: Stroke[]; colour?: Stroke[] } = {};
/** Worked out when first needed, then kept. */
const strokesOf = (part: "shading" | "colour") =>
  (strokes[part] ??= (part === "shading" ? SHADING : COLOURING).flatMap((pass) => hatch(pass).map((line) => ({ line, pass }))));

/** Draws the map in charcoal, picking up where the pen last stopped. */
export class Sketch {
  /** How far along its journey the pen is, and the stretch it is on. */
  private outlined = 0;
  private step = 0;
  private filled = { shading: 0, colour: 0 };

  constructor(private context: Context, private scale: number) {
    context.lineCap = context.lineJoin = "round";
  }

  draw({ outline, shading, colour }: Drawn) {
    this.outlineTo(outline * journey);
    if (shading > 0) this.fillTo("shading", shading);
    if (colour > 0) {
      this.fillTo("colour", colour);
      this.markHere(colour);
    }
  }

  private outlineTo(at: number) {
    for (; this.step < STEPS.length && STEPS[this.step].from < at; this.step++) {
      const step = STEPS[this.step];
      const reached = (at - step.from) / step.length;
      this.outlineStep(step, Math.max(0, (this.outlined - step.from) / step.length), Math.min(1, reached));
      if (reached < 1) break;
    }
    this.outlined = Math.max(this.outlined, at);
  }

  private outlineStep({ line, i, small }: Step, from: number, to: number) {
    const heavy = small ? 0.45 : 1.25;
    for (const pass of [0, 1]) {
      const [x0, y0, x1, y1] = line.map((v) => v * this.scale);
      const off = (n: number) => (pass ? wobble(n) * heavy : 0);
      const drawn: Line = [x0 + off(i * 2), y0 + off(i * 2 + 1), x1 + off(i * 2 + 2), y1 + off(i * 2 + 3)];
      this.stroke(drawn, from, to, EDGE[pass], 1, heavy * (pass ? 0.7 + pressure(i + 7) * 0.9 : 1.6 + pressure(i) * 2));
    }
  }

  private fillTo(part: "shading" | "colour", share: number) {
    const lines = strokesOf(part), done = this.filled[part], at = share * lines.length;
    for (let i = Math.floor(done); i < Math.min(at, lines.length); i++) {
      const { line, pass } = lines[i];
      const scaled = line.map((v) => v * this.scale) as Line;
      const ink = pass.ink * (0.7 + pressure(i) * 0.6), width = pass.width * (1 + pressure(i + 3) * 1.4);
      this.stroke(scaled, Math.max(0, done - i), Math.min(1, at - i), pass.colour, ink, width);
    }
    this.filled[part] = Math.max(done, at);
  }

  private stroke([x0, y0, x1, y1]: Line, from: number, to: number, colour: string, ink: number, width: number) {
    const { context } = this;
    context.strokeStyle = `rgba(${colour}, ${ink})`;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x0 + (x1 - x0) * from, y0 + (y1 - y0) * from);
    context.lineTo(x0 + (x1 - x0) * to, y0 + (y1 - y0) * to);
    context.stroke();
  }

  /** Marks Lesotho's place in Africa. */
  private markHere(size: number) {
    const { context, scale } = this;
    context.fillStyle = `rgb(${OCHRE})`;
    context.beginPath();
    context.arc(HERE.x * scale, HERE.y * scale, 9 * size * (2 - size) * scale, 0, Math.PI * 2);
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
    sketch = new Sketch(context, height / MAP.height);
    sketch.draw(drawnAt(seconds, readyAt));
  };
  const draw = (now: number) => {
    started ??= now;
    seconds = (now - started) / 1000;
    const drawn = drawnAt(seconds, readyAt);
    sketch.draw(drawn);
    if (drawn.colour === 1) onDone();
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
