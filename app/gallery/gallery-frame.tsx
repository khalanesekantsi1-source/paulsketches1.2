"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = { supabaseUrl: string; publishableKey: string };
type Phase = "connecting" | "live" | "empty" | "error" | "unconfigured";

const STATUS: Record<Phase, string> = {
  connecting: "Connecting to the collection…",
  live: "Live: approved work from Basotho artists",
  empty: "No approved artwork on the walls yet",
  error: "The gallery couldn’t connect. Refresh to try again.",
  unconfigured: "The shared collection isn’t configured yet.",
};

// How long to wait for the gallery to answer before showing an error.
const CONNECT_TIMEOUT_MS = 20_000;
// How long the "live" pill stays up before it fades out of the way.
const LIVE_PILL_MS = 3_500;

export default function GalleryFrame({ supabaseUrl, publishableKey }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  // Documents we've already sent PS_GALLERY_CONNECT to. Connecting twice makes
  // the gallery clear and reload every work, so each page load gets one message.
  const connected = useRef(new WeakSet<Document>());
  const [hash, setHash] = useState("");
  const [phase, setPhase] = useState<Phase>("connecting");
  const [liveExpired, setLiveExpired] = useState(false);
  const configured = Boolean(supabaseUrl && publishableKey);
  const shown: Phase = configured ? phase : "unconfigured";
  const pillHidden = shown === "live" && liveExpired;

  const connectFrame = useCallback(() => {
    if (!supabaseUrl || !publishableKey) return;
    const iframe = frame.current;
    const win = iframe?.contentWindow;
    const doc = iframe?.contentDocument;
    // Wait for the real gallery page: not the initial about:blank, and fully loaded
    // so its message listener exists.
    if (!win || !doc || doc.URL === "about:blank" || doc.readyState !== "complete") return;
    if (connected.current.has(doc)) return;
    connected.current.add(doc);
    win.postMessage({ type: "PS_GALLERY_CONNECT", supabaseUrl, publishableKey }, window.location.origin);
  }, [supabaseUrl, publishableKey]);

  useEffect(() => {
    const readHash = () => setHash(window.location.hash);
    readHash();
    window.addEventListener("hashchange", readHash);

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const type = event.data?.type;
      if (type === "PS_GALLERY_READY") connectFrame();
      if (type === "PS_GALLERY_CONNECTED") setPhase("live");
      if (type === "PS_GALLERY_EMPTY") setPhase("empty");
      if (type === "PS_GALLERY_ERROR") setPhase("error");
    };
    window.addEventListener("message", onMessage);

    // The iframe often finishes loading before React hydrates, so its load event
    // and READY message are missed. Connect now if it's already there.
    connectFrame();

    return () => {
      window.removeEventListener("hashchange", readHash);
      window.removeEventListener("message", onMessage);
    };
  }, [connectFrame]);

  useEffect(() => {
    if (!configured || phase !== "connecting") return;
    const timer = window.setTimeout(() => setPhase("error"), CONNECT_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [configured, phase]);

  useEffect(() => {
    if (phase !== "live") return;
    const timer = window.setTimeout(() => setLiveExpired(true), LIVE_PILL_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <>
      <iframe
        ref={frame}
        title="Paulssketches 3D gallery"
        src={"/gallery-experience.html?embed=1" + hash}
        className="block size-full border-0 bg-[#211f1a]"
        allow="fullscreen"
        onLoad={connectFrame}
      />
      <div
        role="status"
        className={cn(
          "pointer-events-none absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border border-white/20 bg-card/90 px-3 py-2 text-xs text-muted-foreground shadow-lg transition-opacity duration-500 md:bottom-4 md:left-4",
          pillHidden && "opacity-0",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            shown === "live" && "bg-[#4c9561]",
            shown === "connecting" && "animate-pulse bg-ochre",
            (shown === "error" || shown === "unconfigured") && "bg-destructive",
            shown === "empty" && "bg-muted-foreground",
          )}
        />
        {STATUS[shown]}
      </div>
    </>
  );
}
