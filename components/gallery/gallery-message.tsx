"use client";

import { X } from "lucide-react";
import { ArrowLink } from "@/components/site/arrow-link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MESSAGES = {
  unsupported: "This device can't show the 3D gallery.",
  failed: "The gallery didn't load.",
  worksFailed: "The artworks didn't load.",
  empty: "No work is on the walls yet.",
  missingPiece: "That piece isn't on the walls any more.",
} as const;

type GalleryMessageProps = {
  kind: keyof typeof MESSAGES;
  onRetry?: () => void;
  onDismiss?: () => void;
};

/** When there is no gallery to show, the message takes its place. Otherwise it sits above the view. */
export function GalleryMessage({ kind, onRetry, onDismiss }: GalleryMessageProps) {
  const instead = kind === "unsupported" || kind === "failed";
  return (
    <div
      role={instead ? "alert" : "status"}
      className={cn(
        "pointer-events-auto absolute left-1/2 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border bg-card p-5 shadow-lg",
        instead ? "top-1/2 -translate-y-1/2" : "top-20",
      )}
    >
      <p className={cn("font-heading leading-snug", instead ? "text-2xl" : "text-xl", onDismiss && "pr-10")}>{MESSAGES[kind]}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        {onRetry && <Button size="lg" onClick={onRetry}>Try again</Button>}
        <ArrowLink href="/discover">Browse the collection</ArrowLink>
      </div>
      {onDismiss && (
        <Button variant="ghost" aria-label="Dismiss" className="absolute top-2 right-2 size-11" onClick={onDismiss}>
          <X />
        </Button>
      )}
    </div>
  );
}
