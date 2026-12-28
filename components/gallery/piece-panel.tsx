"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLink } from "@/components/site/arrow-link";
import { InquiryForm } from "@/components/site/inquiry-form";
import ShareButton from "@/components/site/share-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { priceLabel, sizeLabel, statusLabel } from "@/lib/artwork";
import { pageSlug, sourceId } from "@/lib/gallery/preview-rooms";
import type { GalleryWork } from "@/lib/gallery/types";
import { cn } from "@/lib/utils";

const DRAG_PIXELS = 30;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 border-b py-2.5 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function About({ work, asking, onAsk }: { work: GalleryWork; asking: boolean; onAsk: () => void }) {
  const size = sizeLabel(work.widthCm, work.heightCm);
  return (
    <div hidden={asking}>
      <Badge variant="outline">{statusLabel(work.status)}</Badge>
      <h2 className="mt-3 text-3xl leading-tight tracking-tight">{work.title}</h2>
      <p className="mt-1.5">
        by{" "}
        {work.profileId ? (
          <Link href={"/artists/" + work.profileId} className="border-b border-ochre hover:text-ochre-deep">{work.artistName}</Link>
        ) : (
          work.artistName
        )}
      </p>
      <dl className="mt-5 border-y">
        {work.medium && <Detail label="Medium">{work.medium}</Detail>}
        {size && <Detail label="Size">{size}</Detail>}
        {(work.price !== null || work.status === "available") && (
          <Detail label="Price">{priceLabel(work.price, work.currency)}</Detail>
        )}
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onAsk}>Ask about this piece</Button>
        <ShareButton title={work.title} />
      </div>
      {work.description && (
        <p className="mt-6 max-w-prose leading-relaxed whitespace-pre-line text-muted-foreground">{work.description}</p>
      )}
      <ArrowLink href={"/artwork/" + pageSlug(work)} className="mt-6">Full details</ArrowLink>
    </div>
  );
}

type PanelProps = { work: GalleryWork; open: boolean; onClose: () => void; onMove: (step: 1 | -1) => void };

function Panel({ work, open, onClose, onMove }: PanelProps) {
  const [asking, setAsking] = useState(false);
  const [tall, setTall] = useState(false);
  const pressed = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const show = (form: boolean) => {
    setAsking(form);
    setTall(form);
    body.current?.scrollTo(0, 0);
    body.current?.focus({ preventScroll: true });
  };

  return (
    <aside
      aria-label={"About " + work.title}
      inert={!open}
      className={cn(
        "pointer-events-auto absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-2xl border-t bg-card shadow-lg transition-[height,translate,visibility] duration-300 ease-out motion-reduce:transition-none",
        "beside:inset-y-0 beside:left-auto beside:h-auto beside:w-[min(25rem,42vw)] beside:rounded-none beside:border-t-0 beside:border-l",
        tall ? "h-[85svh]" : "h-[45svh]",
        !open && "invisible translate-y-full beside:translate-x-full beside:translate-y-0",
      )}
    >
      <button
        type="button"
        aria-label={tall ? "Show less" : "Show more"}
        aria-expanded={tall}
        className="flex h-6 w-full shrink-0 touch-none items-center justify-center beside:hidden"
        onPointerDown={(event) => {
          pressed.current = event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => {
          const dragged = event.clientY - (pressed.current ?? event.clientY);
          if (Math.abs(dragged) >= DRAG_PIXELS) setTall(dragged < 0);
        }}
        onClick={(event) => {
          const dragged = event.detail ? event.clientY - (pressed.current ?? event.clientY) : 0;
          if (Math.abs(dragged) < DRAG_PIXELS) setTall(!tall);
        }}
      >
        <span className="h-1 w-10 rounded-full bg-border" />
      </button>
      <div className="flex shrink-0 items-center gap-1 px-3 beside:justify-end beside:pt-[max(1rem,env(safe-area-inset-top))]">
        {asking && (
          <Button variant="ghost" className="h-11 beside:mr-auto" onClick={() => show(false)}>
            <ArrowLeft data-icon="inline-start" />
            Back
          </Button>
        )}
        <div className={cn("flex beside:hidden", asking && "hidden")}>
          <Button variant="ghost" aria-label="Previous piece" className="size-11" onClick={() => onMove(-1)}>
            <ChevronLeft className="size-5" />
          </Button>
          <Button variant="ghost" aria-label="Next piece" className="size-11" onClick={() => onMove(1)}>
            <ChevronRight className="size-5" />
          </Button>
        </div>
        <Button variant="ghost" aria-label="Step back from this piece" className="ml-auto size-11 beside:ml-0" onClick={onClose}>
          <X className="size-5" />
        </Button>
      </div>
      <div
        ref={body}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none beside:px-6 beside:pr-[max(1.5rem,env(safe-area-inset-right))]"
      >
        <About work={work} asking={asking} onAsk={() => show(true)} />
        {/* Kept while hidden, so stepping away and back doesn't lose what was typed. */}
        <div hidden={!asking}>
          <InquiryForm
            narrow
            artworkId={sourceId(work)}
            artistId={work.artistId}
            title={work.title}
            artistName={work.artistName}
            forSale={work.status === "available"}
            onSent={() => show(false)}
          />
        </div>
      </div>
    </aside>
  );
}

type PiecePanelProps = Omit<PanelProps, "work" | "open"> & { work: GalleryWork | undefined };

/** Slides in beside the piece in view, and keeps the last one while it slides away. */
export function PiecePanel({ work, ...actions }: PiecePanelProps) {
  const [last, setLast] = useState(work);
  if (work && work !== last) setLast(work);
  const shown = work ?? last;
  return shown && <Panel key={shown.id} work={shown} open={Boolean(work)} {...actions} />;
}
