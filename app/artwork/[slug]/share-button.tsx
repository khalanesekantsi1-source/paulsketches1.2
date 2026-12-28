"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function ShareButton({ title }: { title: string }) {
  async function share() {
    const url = window.location.href;
    const shareData = { title: title + " | Paulssketches", text: "Discover this artwork on Paulssketches.", url };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          toast.error("Sharing isn’t available in this browser", { description: "Copy the page address to share it." });
        }
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.success("Artwork link copied");
    } catch {
      toast("Copy the page address from your browser to share this artwork.");
    }
  }

  return (
    <Button type="button" variant="outline" onClick={share}>
      <Share2 data-icon="inline-start" />
      Share
    </Button>
  );
}
