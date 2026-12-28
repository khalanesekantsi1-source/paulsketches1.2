import type { Lesson } from "@/lib/gallery/guide";
import { cn } from "@/lib/utils";

/** Drawn on a 24 by 24 grid with the fingertip at 8, 2. The strokes are Lucide's pointer. */
const HAND = [
  "M22 14a8 8 0 0 1-8 8",
  "M18 11v-1a2 2 0 0 0-2-2 2 2 0 0 0-2 2",
  "M14 10V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v1",
  "M10 9.5V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v10",
  "M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
];
const PALM = "M6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 0a2 2 0 0 1 4 1.2a2 2 0 0 1 4 .8v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L6 14Z";

/** A hand pointing up. `className` moves it; its fingertip is the point it turns and shrinks about. */
function Hand({ className }: { className?: string }) {
  return (
    <g className={cn("[transform-box:view-box] [transform-origin:8px_2px]", className)}>
      <path d={PALM} className="fill-card" />
      <g className="fill-none stroke-ink" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round">
        {HAND.map((d) => <path key={d} d={d} />)}
      </g>
    </g>
  );
}

function Ripple({ className }: { className: string }) {
  return (
    <circle cx={8} cy={2.6} r={6} strokeWidth={0.8} className={cn("fill-none stroke-ochre opacity-0 [transform-box:fill-box] origin-center", className)} />
  );
}

/** An index finger tapping twice. */
export function DoubleTapHand({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="-6 -6 34 34" className={cn("overflow-visible", className)}>
      <Ripple className="animate-ripple-first" />
      <Ripple className="animate-ripple-second" />
      <Hand className="animate-double-tap" />
    </svg>
  );
}

const PICTURES = [-44, -8, 28, 64, 100, 136, 172];

/** A small moving picture of each way of getting around. */
export function LessonPicture({ lesson, className }: { lesson: Lesson; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 84" className={cn("overflow-hidden rounded-lg bg-paper-deep", className)}>
      <path d="M0 56H120V84H0Z" className="fill-ochre/30" />
      <g className={cn(lesson === "look" && "animate-look-view")}>
        {lesson !== "through" && (
          <g className="fill-card stroke-ink" strokeWidth={1.6}>
            {(lesson === "look" ? PICTURES : [22, 80]).map((x) => <rect key={x} x={x} y={18} width={18} height={22} />)}
          </g>
        )}
        <path d="M-60 56H190" className="stroke-ink/70" strokeWidth={1.6} />
      </g>
      {lesson === "through" && (
        <>
          <path d="M42 56V14H78V56" className="fill-ink/80" />
          <path d="M42 56V14L50 19V60Z M78 56V14L70 19V60Z" className="fill-earth stroke-ochre/60" strokeWidth={0.8} />
          <path d="M50 56H70L74 66H46Z" className="fill-ochre/50" />
        </>
      )}
      {lesson === "walk" && (
        <g className="fill-none stroke-ink/25" strokeWidth={1}>
          <path d="M60 56L10 84 M60 56L44 84 M60 56L76 84 M60 56L110 84" />
        </g>
      )}
      {lesson === "look" && (
        <g transform="translate(50 40) scale(1.5)"><Hand className="animate-look-hand" /></g>
      )}
      {lesson === "walk" && (
        <g transform="translate(48 52) scale(1.3)">
          <ellipse cx={8} cy={2.6} rx={8} ry={3} strokeWidth={0.9} className="fill-none stroke-ochre-deep opacity-0 [transform-box:fill-box] origin-center animate-ripple-first" />
          <Hand className="animate-single-tap" />
        </g>
      )}
      {lesson === "through" && (
        <g transform="translate(48 36) scale(1.5)">
          <Ripple className="animate-ripple-first" />
          <Ripple className="animate-ripple-second" />
          <Hand className="animate-double-tap" />
        </g>
      )}
    </svg>
  );
}
