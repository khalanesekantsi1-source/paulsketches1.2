"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";
import { DoorInvite } from "./door-invite";
import { SoundButton } from "./sound-button";

const FADE_MS = 400;

/**
 * Wraps the landing page. Any link to the gallery fades the page away to show the entrance behind it,
 * then changes the address, so there is no cut. Without JavaScript they are ordinary links.
 */
export function LandingCurtain({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const open = useGallery((state) => state.stage === "landing");
  const revealed = useGallery((state) => state.revealed);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    const { landingScroll } = useGallery.getState();
    if (landingScroll) window.scrollTo({ top: landingScroll, behavior: "instant" });
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function enter() {
    if (timer.current) return;
    const { send, setLandingScroll } = useGallery.getState();
    setLandingScroll(window.scrollY);
    send({ type: "ENTER" });
    timer.current = setTimeout(() => router.push("/gallery", { scroll: false }), FADE_MS);
  }

  function followLink(event: React.MouseEvent) {
    const link = (event.target as HTMLElement).closest("a");
    if (link?.getAttribute("href") !== "/gallery") return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    enter();
  }

  return (
    <div
      onClickCapture={followLink}
      inert={!open}
      data-crossfade
      data-revealed={revealed || undefined}
      className={cn("relative z-10 flex flex-1 flex-col transition-opacity duration-400", !open && "opacity-0")}
    >
      <DoorInvite onEnter={enter} />
      {children}
      <SoundButton className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-20" />
    </div>
  );
}
