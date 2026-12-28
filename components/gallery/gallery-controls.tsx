"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, Map as MapIcon, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import { ArrowLink } from "@/components/site/arrow-link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { neighbour } from "@/lib/gallery/motion";
import { placeName } from "@/lib/gallery/names";
import type { Place, Plan } from "@/lib/gallery/plan";
import { pageSlug } from "@/lib/gallery/preview-rooms";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";
import { backToLanding } from "./address";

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
    <p className="rounded-lg bg-foreground/85 px-4 py-2 text-sm text-background">Drag to look, tap the floor to walk</p>
  );
}

type GalleryControlsProps = { plan: Plan; onGo: (place: Place) => void };

export function GalleryControls({ plan, onGo }: GalleryControlsProps) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const { stage, slug, place } = useGallery(useShallow(({ stage, slug, place }) => ({ stage, slug, place })));
  const settled = stage === "inside" || stage === "viewing";
  const piece = stage === "viewing" ? plan.hung.find((h) => h.work.slug === slug)?.work : undefined;
  const places: Place[] = [0, "rotunda", ...plan.rooms.filter((room) => room.open).map((room) => room.id)];

  const exit = useCallback(() => {
    useGallery.getState().send({ type: "LEAVE" });
    if (!backToLanding()) router.push("/");
  }, [router]);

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
      if (mapOpen || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "[") move(-1);
      else if (event.key === "]") move(1);
      else if (event.key === "Escape") {
        const { stage: now, send } = useGallery.getState();
        if (now === "viewing") send({ type: "CLOSE" });
        else exit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mapOpen, move, exit]);

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label="Gallery controls"
      className="pointer-events-none absolute inset-0 flex flex-col justify-between pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <Button variant="outline" size="lg" className="pointer-events-auto bg-card shadow-sm" onClick={exit}>
          <ArrowLeft data-icon="inline-start" />
          Exit gallery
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
      </div>

      <div className={cn("flex flex-col items-center gap-3 transition-opacity duration-300", !settled && "opacity-0")} inert={!settled}>
        <Hint />
        <div className="pointer-events-auto flex w-full max-w-lg items-center gap-1 rounded-xl border bg-card p-1.5 shadow-md">
          <Button variant="ghost" aria-label="Previous piece" className="size-11 shrink-0" disabled={!plan.hung.length} onClick={() => move(-1)}>
            <ChevronLeft className="size-5" />
          </Button>
          <div className="min-w-0 flex-1 px-1 text-center">
            <p aria-live="polite" className="leading-tight">
              <span className="block truncate font-heading text-lg">{piece ? piece.title : placeName(place)}</span>
              {piece && <span className="block truncate text-sm text-muted-foreground">{piece.artistName}</span>}
            </p>
            {piece && (
              <ArrowLink href={"/artwork/" + pageSlug(piece)} className="mt-1.5">Full details</ArrowLink>
            )}
          </div>
          {piece && (
            <Button variant="ghost" aria-label="Step back from this piece" className="size-11 shrink-0" onClick={close}>
              <X className="size-5" />
            </Button>
          )}
          <Button variant="ghost" aria-label="Next piece" className="size-11 shrink-0" disabled={!plan.hung.length} onClick={() => move(1)}>
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
