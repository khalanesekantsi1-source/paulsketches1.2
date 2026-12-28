"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const OPEN_FOR_SECONDS = 300;

const LABELS: Record<string, string> = {
  wants_to_buy: "Wants to buy",
  art_form: "Art form",
  needed_by: "Needed by",
};
const label = (key: string) => LABELS[key] ?? (key[0].toUpperCase() + key.slice(1)).replaceAll("_", " ");

type InquiryDetailsProps = {
  details: Record<string, unknown> | null;
  /** Administrators can open the pictures people attach. */
  canOpenFiles?: boolean;
};

/** Everything an enquiry says beyond its message. */
export function InquiryDetails({ details, canOpenFiles = false }: InquiryDetailsProps) {
  const [opening, setOpening] = useState<string | null>(null);
  if (!details) return null;
  const { files, ...rest } = details;
  const facts = Object.entries(rest).filter(([, value]) => value !== null && value !== "");
  const pictures = Array.isArray(files) ? files.filter((file): file is string => typeof file === "string") : [];

  async function open(path: string) {
    // Opened before waiting, or the browser would block it as a pop-up.
    const tab = window.open("", "_blank");
    setOpening(path);
    const result = await createClient()?.storage.from("references").createSignedUrl(path, OPEN_FOR_SECONDS);
    setOpening(null);
    if (result?.data && tab) {
      tab.opener = null;
      tab.location.href = result.data.signedUrl;
      return;
    }
    tab?.close();
    toast.error("That picture couldn’t be opened", { description: "Refresh the page and try again." });
  }

  if (!facts.length && !pictures.length) return null;
  return (
    <div className="mt-2 text-xs text-muted-foreground">
      {facts.length > 0 && <p>{facts.map(([key, value]) => `${label(key)}: ${value}`).join(", ")}</p>}
      {pictures.length > 0 && !canOpenFiles && (
        <p>{pictures.length === 1 ? "1 picture attached" : `${pictures.length} pictures attached`}</p>
      )}
      {pictures.length > 0 && canOpenFiles && (
        <div className="mt-2 flex flex-wrap gap-2">
          {pictures.map((path, i) => (
            <Button key={path} type="button" variant="outline" disabled={opening === path} onClick={() => open(path)}>
              Open picture {i + 1}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
