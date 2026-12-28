"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Engagement = { artwork_id: string; title: string; opens: number; averageSeconds: number; totalSeconds: number };
type Presence = { section?: string; joinedAt?: number };

export default function AnalyticsPanel({ engagement, setupReady }: { engagement: Engagement[]; setupReady: boolean }) {
  const [visitors, setVisitors] = useState(0);
  const [sections, setSections] = useState<Record<string, number>>({});
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const db = createClient();
    if (!db) return;
    const channel = db.channel("ps-live-visitors", { config: { presence: { key: "admin-" + crypto.randomUUID() } } });
    const update = () => {
      const state = channel.presenceState() as Record<string, Presence[]>;
      let total = 0;
      const bySection: Record<string, number> = {};
      for (const entries of Object.values(state)) {
        for (const entry of entries) {
          if (String(entry.section || "") === "Admin") continue;
          total++;
          const section = entry.section || "Browsing";
          bySection[section] = (bySection[section] || 0) + 1;
        }
      }
      setVisitors(total);
      setSections(bySection);
    };
    channel.on("presence", { event: "sync" }, update)
      .on("presence", { event: "join" }, update)
      .on("presence", { event: "leave" }, update)
      .subscribe(async (status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") {
          await channel.track({ section: "Admin", joinedAt: Date.now() });
          update();
        }
      });
    return () => { void db.removeChannel(channel); };
  }, []);

  const sectionRows = useMemo(() => Object.entries(sections).sort((a,b) => b[1]-a[1]), [sections]);

  return <section className="panel admin-analytics-panel">
    <div className="admin-section-label">Audience intelligence</div>
    <h2>Live visitors</h2>
    <div className="admin-live-count"><strong>{connected ? visitors : "—"}</strong><span><i className={connected ? "admin-live-dot" : ""}/>{connected ? "Connected to live presence" : "Connecting to live presence…"}</span></div>
    <p className="prose">Counts active, visible gallery sessions. Presence is temporary and anonymous; no names, emails or visitor identifiers are shown.</p>
    <div className="admin-live-sections">{sectionRows.length ? sectionRows.map(([section,count]) => <div key={section}><span>{section}</span><b>{count}</b></div>) : <small>No other active visitors detected right now.</small>}</div>
    <div className="admin-section-label" style={{marginTop:28}}>Artwork engagement</div>
    <h2>Most-viewed full-screen pieces</h2>
    {!setupReady ? <p className="prose">Engagement tracking is prepared in this preview, but its separate database migration has not been applied. No engagement figures are being estimated or displayed.</p> :
      engagement.length ? <div className="admin-engagement-list">{engagement.map((item) => <div className="admin-engagement-row" key={item.artwork_id}><div><b>{item.title}</b><small>{item.opens} full-view opens · {item.averageSeconds}s average view</small></div><strong>{item.totalSeconds}s</strong></div>)}</div> :
      <p className="prose">No full-view engagement has been recorded yet.</p>}
  </section>;
}
