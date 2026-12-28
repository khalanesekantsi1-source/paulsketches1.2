import { cn } from "@/lib/utils";

export function initials(name: string) {
  return name.replace(/[^\p{L}\p{N}\s]/gu, "").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "A";
}

/** Initials set in the serif face on a warm paper disc, used where artists have no photo. */
export function ArtistInitials({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full border border-ochre/40 bg-paper-deep font-heading text-ochre-deep",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
