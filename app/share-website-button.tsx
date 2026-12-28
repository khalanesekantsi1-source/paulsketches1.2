"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function ShareWebsiteButton({ className }: { className?: string }) {
  async function shareWebsite() {
    const url = window.location.origin;
    const shareData = {
      title: "Paulssketches",
      text: "Discover Basotho artists and their work on Paulssketches.",
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Website link copied");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Website link copied");
      } catch {
        toast("Copy this link to share", { description: url });
      }
    }
  }

  return (
    <button
      type="button"
      onClick={shareWebsite}
      className={cn("inline-flex items-center gap-2 text-sm transition-colors hover:text-ochre", className)}
    >
      <Share2 className="size-4" aria-hidden="true" />
      Share Paulssketches
    </button>
  );
}
