"use client";

import { useEffect, useState } from "react";
import { rank, type Ranked } from "@/lib/admin/analytics";
import { LIVE_CHANNEL } from "@/lib/audience";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { RankedBars } from "./ranked-bars";
import { StatTile } from "./stat-tile";

/** Which parts of the site are open right now, or null until that is known. */
function useLiveVisitors(): Ranked[] | null {
  const [sections, setSections] = useState<Ranked[] | null>(null);
  useEffect(() => {
    const db = createClient();
    if (!db) return;
    const channel = db.channel(LIVE_CHANNEL);
    channel
      .on("presence", { event: "sync" }, () => {
        // Each browser tab is listed once, with the last thing it said.
        const visitors = Object.values(channel.presenceState<{ section?: string }>()).map((said) => said.at(-1)?.section ?? "Other pages");
        setSections(rank(visitors));
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") setSections(null);
      });
    return () => void db.removeChannel(channel);
  }, []);
  return sections;
}

const total = (sections: Ranked[]) => sections.reduce((sum, section) => sum + section.count, 0);

function Dot({ isOn }: { isOn: boolean }) {
  return <span aria-hidden="true" className={cn("mr-1.5 inline-block size-2 rounded-full", isOn ? "bg-chart-2" : "bg-input")} />;
}

export function LiveTile() {
  const sections = useLiveVisitors();
  return (
    <StatTile
      label="On the site now"
      value={sections ? total(sections) : "–"}
      detail={
        <>
          <Dot isOn={Boolean(sections)} />
          {!sections ? "Connecting" : sections.length ? `Most in ${sections[0].name}` : "Nobody at the moment"}
        </>
      }
    />
  );
}

export function LiveCard({ className }: { className?: string }) {
  const sections = useLiveVisitors();
  return (
    <RankedBars
      className={className}
      title="On the site now"
      description="Pages open in front of someone. No names or details are kept."
      rows={(sections ?? []).map(({ name, count }) => ({ key: name, label: name, value: count }))}
      empty={sections ? "Nobody is on the site at the moment." : "Connecting…"}
    >
      {sections && sections.length > 0 && (
        <p className="mb-5 text-4xl font-semibold tracking-tight">
          {total(sections)}
          <span className="ml-2 text-sm font-normal tracking-normal text-muted-foreground"><Dot isOn />{total(sections) === 1 ? "visitor" : "visitors"}</span>
        </p>
      )}
    </RankedBars>
  );
}
