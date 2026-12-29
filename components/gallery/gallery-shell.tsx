"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Component, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import { asset } from "@/lib/gallery/asset";
import { crashedBefore } from "@/lib/gallery/crash";
import { buildPlan } from "@/lib/gallery/plan";
import { pieceFromHash } from "@/lib/gallery/stage";
import { useGallery } from "@/lib/gallery/store";
import type { GalleryWork } from "@/lib/gallery/types";
import { cn } from "@/lib/utils";
import { clearPieceFromAddress, noteLandingBehind, showPieceInAddress } from "./address";
import { GalleryControls } from "./gallery-controls";
import { GalleryMessage } from "./gallery-message";
import { Loader } from "./loader";
import { startMusic } from "./music";
import { useLiveWorks } from "./use-live-works";
import { useViewCounts } from "./use-view-counts";

const GalleryCanvas = dynamic(() => import("./gallery-canvas"), { ssr: false });

let webGL: boolean | undefined;
function supportsWebGL() {
  if (webGL !== undefined) return webGL;
  const context = document.createElement("canvas").getContext("webgl2");
  // Browsers keep it for a while otherwise, and it costs memory.
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return (webGL = Boolean(context));
}
const noSubscription = () => () => {};
const reload = () => window.location.reload();

/** Catches a 3D view that fails to download or draw. */
class Guard extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    useGallery.getState().setBroken();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The address decides whether the visitor is inside. Opening and closing pieces updates it in turn. */
function useAddress(inGallery: boolean, works: GalleryWork[], failed: boolean) {
  const wasInGallery = useRef<boolean | null>(null);
  const cameByHistory = useRef(false);

  useEffect(() => {
    const { send, setMissingPiece } = useGallery.getState();
    const isHung = (slug: string) => works.some((work) => work.slug === slug);

    const read = () => {
      const slug = pieceFromHash(window.location.hash);
      if (slug && isHung(slug)) {
        setMissingPiece(false);
        send({ type: "VIEW", slug });
        return;
      }
      const named = window.location.hash.startsWith("#piece=");
      send({ type: "CLOSE" });
      // When no works loaded, the link may be fine: keep it for "Try again".
      if (named && !failed) {
        // The message outlives the address, which is tidied so that reloading doesn't repeat it.
        setMissingPiece(true);
        clearPieceFromAddress();
      }
    };
    const onHistory = () => {
      cameByHistory.current = true;
      if (inGallery && window.location.pathname === "/gallery") read();
    };
    window.addEventListener("popstate", onHistory);

    if (!inGallery) {
      send({ type: "LEAVE" });
      // With nothing drawn there is no walk out to wait for.
      if (!useGallery.getState().ready) send({ type: "LEFT" });
      setMissingPiece(false);
    } else {
      if (wasInGallery.current === false && !cameByHistory.current) noteLandingBehind();
      // Arriving afresh: an earlier visit's message no longer applies.
      if (!wasInGallery.current) setMissingPiece(false);
      send({ type: "ENTER" });
      read();
    }
    wasInGallery.current = inGallery;
    cameByHistory.current = false;

    const unsubscribe = useGallery.subscribe((state, previous) => {
      if (!inGallery || window.location.pathname !== "/gallery") return;
      if (state.stage === "viewing" && state.missingPiece) setMissingPiece(false);
      if (state.stage === "viewing" && state.slug && state.slug !== previous.slug) showPieceInAddress(state.slug);
      if (previous.stage === "viewing" && state.stage === "inside") clearPieceFromAddress();
    });
    return () => {
      window.removeEventListener("popstate", onHistory);
      unsubscribe();
    };
  }, [inGallery, works, failed]);

  // Leaving for another page ends the visit, so the next one starts at the entrance.
  useEffect(() => () => {
    const { send, setReady, setRevealed, stopResting, setDoorsOpen, setWalkedOut, setMuralUp, setVeiled, setLandingScroll } = useGallery.getState();
    send({ type: "LEAVE" });
    send({ type: "LEFT" });
    setReady(false);
    setRevealed(false);
    stopResting();
    setDoorsOpen(false);
    setWalkedOut(false);
    setMuralUp(false);
    setVeiled(false);
    setLandingScroll(0);
  }, []);
}

type GalleryShellProps = { works: GalleryWork[]; failed: boolean; children: React.ReactNode };

/** Holds the one 3D view behind both the landing page and the gallery, so moving between them never reloads it. */
export function GalleryShell({ works, failed: worksFailed, children }: GalleryShellProps) {
  const inGallery = usePathname() === "/gallery";
  const { aspects, stage, ready, revealed, resting, broken, missingPiece, veiled } = useGallery(
    useShallow(({ aspects, stage, ready, revealed, resting, broken, missingPiece, veiled }) => ({ aspects, stage, ready, revealed, resting, broken, missingPiece, veiled })),
  );
  const { ask, setMissingPiece } = useGallery.getState();
  const supported = useSyncExternalStore(noSubscription, supportsWebGL, () => true);
  const hanging = useLiveWorks(works, inGallery);
  const [failed] = useState(worksFailed);
  useViewCounts(works);
  const plan = useMemo(() => buildPlan(hanging, aspects), [hanging, aspects]);
  useAddress(inGallery, hanging, failed);
  const inside = inGallery || stage !== "landing";
  // A page that ran out of memory would only do so again, and then the browser gives up on the site altogether.
  const crashed = useSyncExternalStore(noSubscription, crashedBefore, () => false);
  const canShow = supported && !broken && !crashed;
  const shown = canShow && ready;
  // Only fetched for a visitor who would otherwise see bare paper.
  const [needsStill, setNeedsStill] = useState(false);
  if (!needsStill && revealed && !resting && !shown) setNeedsStill(true);

  useEffect(startMusic, []);
  useEffect(() => {
    if (!canShow) useGallery.getState().setRevealed(true);
  }, [canShow]);

  return (
    <>
      <div className={cn("fixed inset-0 z-0 bg-paper", inGallery ? "touch-none" : "pointer-events-none")}>
        {canShow && (
          <Guard>
            <GalleryCanvas plan={plan} active={inGallery} />
          </Guard>
        )}
        {/* Taken from where the 3D view starts, and cropped the way its camera is, so the two line up. */}
        {needsStill && (
          <picture
            data-crossfade
            className={cn("pointer-events-none absolute inset-0 transition-opacity duration-500", shown && "opacity-0")}
          >
            <source media="(orientation: portrait)" srcSet={asset("entrance-tall.webp")} />
            <img src={asset("entrance-wide.webp")} alt="" className="size-full object-cover" />
          </picture>
        )}
        <div
          data-crossfade
          className={cn(
            "pointer-events-none absolute inset-0 bg-paper transition-opacity duration-250",
            veiled ? "opacity-100" : "opacity-0",
          )}
        />
        {/* Bare paper for the drawing to wait on, so that the gallery then appears gently. */}
        <div
          data-crossfade
          className={cn("pointer-events-none absolute inset-0 bg-paper transition-opacity duration-700", !resting && "opacity-0")}
        />
        {revealed && inside && canShow && !ready && (
          <div role="status" className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-border">
            <div className="h-full w-1/3 animate-gallery-loading bg-ochre" />
            <span className="sr-only">Opening the gallery</span>
          </div>
        )}
      </div>
      {children}
      {inGallery && (
        <div className="pointer-events-none fixed inset-0 z-10">
          <GalleryControls plan={plan} onGo={(place) => ask({ goTo: place })} />
          {!supported ? (
            <GalleryMessage kind="unsupported" />
          ) : broken || crashed ? (
            <GalleryMessage kind="failed" onRetry={reload} />
          ) : failed ? (
            <GalleryMessage kind="worksFailed" onRetry={reload} />
          ) : !hanging.length ? (
            <GalleryMessage kind="empty" />
          ) : missingPiece ? (
            <GalleryMessage kind="missingPiece" onDismiss={() => setMissingPiece(false)} />
          ) : null}
        </div>
      )}
      <Loader inGallery={inGallery} />
    </>
  );
}
