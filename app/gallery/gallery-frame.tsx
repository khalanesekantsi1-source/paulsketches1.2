"use client";

import { useEffect, useRef, useState } from "react";

type Props = { supabaseUrl: string; publishableKey: string };

export default function GalleryFrame({ supabaseUrl, publishableKey }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [hash, setHash] = useState("");
  const [status, setStatus] = useState("Connecting to the shared collection…");

  function connectFrame() {
    if (!supabaseUrl || !publishableKey) {
      setStatus("The shared collection is not configured yet.");
      return;
    }
    frame.current?.contentWindow?.postMessage(
      { type: "PS_GALLERY_CONNECT", supabaseUrl, publishableKey },
      window.location.origin,
    );
  }

  useEffect(() => {
    const readHash = () => setHash(window.location.hash);
    readHash();
    window.addEventListener("hashchange", readHash);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "PS_GALLERY_READY") connectFrame();
      if (event.data?.type === "PS_GALLERY_CONNECTED") setStatus("LIVE · APPROVED WORK FROM BASOTHO ARTISTS");
      if (event.data?.type === "PS_GALLERY_EMPTY") setStatus("The gallery is ready for approved artwork.");
      if (event.data?.type === "PS_GALLERY_ERROR") setStatus("The gallery could not connect. Refresh to try again.");
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("hashchange", readHash);
      window.removeEventListener("message", onMessage);
    };
  }, [supabaseUrl, publishableKey]);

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
        className="pointer-events-none absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border border-white/20 bg-card/90 px-3 py-2 font-mono text-[10px] tracking-wide text-muted-foreground shadow-lg md:bottom-4 md:left-4"
        role="status"
      >
        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-[#4c9561]" aria-hidden="true" />
        {status}
      </div>
    </>
  );
}
