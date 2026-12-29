"use client";

import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGallery } from "@/lib/gallery/store";
import { cn } from "@/lib/utils";
import { rememberSound } from "./music";

/** Shows whether music can be heard, so while the browser is still keeping it silent a press turns it on. */
export function SoundButton({ className }: { className?: string }) {
  const music = useGallery((state) => state.music);
  return (
    <Button
      variant="outline"
      aria-label="Music"
      aria-pressed={music}
      title={music ? "Turn the music off" : "Turn the music on"}
      className={cn("pointer-events-auto size-11 bg-card shadow-sm aria-pressed:bg-card", className)}
      onClick={() => rememberSound(!music)}
    >
      {music ? <Volume2 className="size-5" /> : <VolumeX className="size-5 text-muted-foreground" />}
    </Button>
  );
}
