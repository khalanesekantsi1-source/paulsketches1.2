"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, Map as MapIcon, PenLine, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import { CommissionSheet } from "@/components/site/commission-form";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { neighbour } from "@/lib/gallery/motion";
import { placeName } from "@/lib/gallery/names";
import type { Place, Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";
import { backToLanding } from "./address";
import { rememberSound } from "./music";
import { PiecePanel } from "./piece-panel";

const HINT_SEEN = "gallery-hint-seen";
const noSubscription = () => () => {};

function hintSeen() {
  try {
    return localStorage.getItem(HINT_SEEN) === "yes";
  } catch {
    return false;
  }
}

/** Shows once per browser, until the visitor first moves. */
function Hint() {
  const hasMoved = useGallery((state) => state.hasMoved);
  const seenBefore = useSyncExternalStore(noSubscription, hintSeen, () => true);
  useEffect(() => {
    if (!hasMoved) return;
    try {
      localStorage.setItem(HINT_SEEN, "yes");
    } catch {
      // Private browsing: the hint simply shows again next time.
    }
  }, [hasMoved]);
  if (seenBefore || hasMoved) return null;
  return (
    <p className="rounded-lg bg-foreground/85 px-4 py-2 text-center text-sm text-balance text-background">
      Drag to look, tap the floor to walk, double-tap a doorway to go through
    </p>
  );
}

function SoundButton({ className }: { className?: string }) {
  const sound = useGallery((state) => state.sound);
  return (
    <Button
      variant="outline"
      aria-label="Music"
      aria-pressed={sound}
      title={sound ? "Turn the music off" : "Turn the music on"}
      className={cn("pointer-events-auto size-11 bg-card shadow-sm aria-pressed:bg-card", className)}
      onClick={() => rememberSound(!sound)}
    >
      {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5 text-muted-foreground" />}
    </Button>
  );
}

type GalleryControlsProps = { plan: Plan; onGo: (place: Place) => void };

export function GalleryControls({ plan, onGo }: GalleryControlsProps) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [commissioning, setCommissioning] = useState(false);
  const { stage, slug, place } = useGallery(useShallow(({ stage, slug, place }) => ({ stage, slug, place })));
  const settled = stage === "inside" || stage === "viewing";
  const piece = stage === "viewing" ? plan.hung.find((h) => h.work.slug === slug)?.work : undefined;
  const places: Place[] = [0, "rotunda", ...plan.rooms.filter((room) => room.open).map((room) => room.id)];

  const exit = useCallback(() => {
    useGallery.getState().send({ type: "LEAVE" });
    if (!backToLanding()) router.push("/");
  }, [router]);

  // Walking out through the entrance leaves, just as the Exit button does.
  useEffect(() => useGallery.subscribe((state, before) => {
    if (!state.walkedOut || before.walkedOut) return;
    state.setWalkedOut(false);
    exit();
  }), [exit]);

  const move = useCallback((step: 1 | -1) => {
    const { slug: current, here, closed, send, setHasMoved } = useGallery.getState();
    const next = neighbour(plan.hung, current, here, step, closed);
    if (next) send({ type: "PICK", slug: next.work.slug });
    setHasMoved();
  }, [plan]);

  /** Gives the keyboard somewhere to start when the control or link last used has gone. */
  const focusControls = useCallback(() => {
    root.current?.focus({ preventScroll: true });
  }, []);

  const close = () => {
    useGallery.getState().send({ type: "CLOSE" });
    focusControls();
  };

  useEffect(() => {
    router.prefetch("/");
    focusControls();
  }, [router, focusControls]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (mapOpen || commissioning || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const typing = (event.target as HTMLElement | null)?.closest?.("input, textarea, select");
      if (event.key === "[" && !typing) move(-1);
      else if (event.key === "]" && !typing) move(1);
      else if (event.key === "Escape") {
        const { stage: now, send } = useGallery.getState();
        if (now === "viewing") send({ type: "CLOSE" });
        else exit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mapOpen, commissioning, move, exit]);

  return (
    <div ref={root} tabIndex={-1} role="group" aria-label="Gallery controls" className="absolute inset-0 overflow-hidden outline-none">
      <div
        className={cn(
          "absolute inset-0 flex flex-col justify-between pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] transition-[right] duration-300 ease-out motion-reduce:transition-none",
          piece && "beside:right-[min(25rem,42vw)]",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <Button variant="outline" size="lg" className="pointer-events-auto bg-card shadow-sm" onClick={exit}>
            <ArrowLeft data-icon="inline-start" />
            <span>Exit<span className="max-sm:sr-only"> gallery</span></span>
          </Button>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              size="lg"
              className="pointer-events-auto bg-card shadow-sm"
              disabled={!settled}
              onClick={() => setCommissioning(true)}
            >
              <PenLine data-icon="inline-start" />
              <span>Commission<span className={cn("max-sm:sr-only", piece && "max-lg:sr-only")}> a piece</span></span>
            </Button>
            <DropdownMenu open={mapOpen} onOpenChange={setMapOpen}>
              <DropdownMenuTrigger
                disabled={!settled}
                render={<Button variant="outline" size="lg" className="pointer-events-auto bg-card shadow-sm" />}
              >
                <MapIcon data-icon="inline-start" />
                Map
              </DropdownMenuTrigger>
              {/* Back on the Map button, the arrow keys would open it again instead of walking. */}
              <DropdownMenuContent align="end" className="min-w-44" finalFocus={focusControls}>
                {places.map((name) => (
                  <DropdownMenuItem key={name} className="min-h-11 px-3 text-base" onClick={() => onGo(name)}>
                    {placeName(name)}
                    {name === place && <span className="ml-auto text-sm text-muted-foreground">You&apos;re here</span>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {/* On a phone it would sit over the piece. */}
            <SoundButton className={cn(piece && "hidden beside:inline-flex")} />
          </div>
        </div>

        <div
          className={cn("flex flex-col items-center gap-3 transition-opacity duration-300", !settled && "opacity-0", piece && "hidden beside:flex")}
          inert={!settled}
        >
          <Hint />
          <div className="pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-xl border bg-card p-1.5 shadow-md">
            <Button variant="ghost" aria-label="Previous piece" className="size-11 shrink-0" disabled={!plan.hung.length} onClick={() => move(-1)}>
              <ChevronLeft className="size-5" />
            </Button>
            <p className="min-w-0 flex-1 truncate px-1 text-center font-heading text-lg">{placeName(place)}</p>
            <Button variant="ghost" aria-label="Next piece" className="size-11 shrink-0" disabled={!plan.hung.length} onClick={() => move(1)}>
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {settled && (piece ? `${piece.title} by ${piece.artistName}` : placeName(place))}
      </p>
      <PiecePanel work={piece} onClose={close} onMove={move} />
      <CommissionSheet open={commissioning} onOpenChange={setCommissioning} finalFocus={focusControls} />
    </div>
  );
}
