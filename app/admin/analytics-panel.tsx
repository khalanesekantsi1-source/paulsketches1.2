"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Engagement = { artwork_id: string; title: string; opens: number; averageSeconds: number; totalSeconds: number };
type Presence = { section?: string; joinedAt?: number };

export default function AnalyticsPanel({ engagement, setupReady, recordedViews, siteVisitStats }: {
  engagement: Engagement[];
  setupReady: boolean;
  recordedViews: { artwork_id: string; title: string; count: number }[];
  siteVisitStats: { visits: number; uniqueVisitors: number; ready: boolean };
}) {
  const [visitors, setVisitors] = useState(0);
  const [sections, setSections] = useState<Record<string, number>>({});
  const [connected, setConnected] = useState(false);
  const [dailyStats, setDailyStats] = useState(siteVisitStats);

  useEffect(() => {
    let active = true;

    async function refreshDailyStats() {
      const client = createClient();
      if (!client) return;
      const { data, error } = await client.rpc("get_site_visit_stats");
      if (!active || error) return;
      const row = Array.isArray(data) ? data[0] : null;
      setDailyStats({
        visits: Number(row?.visits ?? 0),
        uniqueVisitors: Number(row?.unique_visitors ?? 0),
        ready: true,
      });
    }

    const interval = window.setInterval(() => {
      void refreshDailyStats();
    }, 30000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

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
    <h2>Visits today</h2>
    <div className="activity-strip admin-daily-visits">
      <div><b>{dailyStats.ready ? dailyStats.visits.toLocaleString() : "—"}</b><span>Visits today</span></div>
      <div><b>{dailyStats.ready ? dailyStats.uniqueVisitors.toLocaleString() : "—"}</b><span>Unique visitors today</span></div>
    </div>
    <p className="prose">Visits count one browser session per tab each day. Unique visitors are estimated with an anonymous browser ID, not names or contact details. Totals roll over at midnight Lesotho time; previous days remain stored.</p>
    <div className="admin-section-label" style={{marginTop:28}}>Live audience</div>
    <h2>Live visitors</h2>
    <div className="admin-live-count"><strong>{connected ? visitors : "—"}</strong><span><i className={connected ? "admin-live-dot" : ""}/>{connected ? "Connected to live presence" : "Connecting to live presence…"}</span></div>
    <p className="prose">Counts active, visible gallery sessions. Presence is temporary and anonymous; no names, emails or visitor identifiers are shown.</p>
    <div className="admin-live-sections">{sectionRows.length ? sectionRows.map(([section,count]) => <div key={section}><span>{section}</span><b>{count}</b></div>) : <small>No other active visitors detected right now.</small>}</div>
    <div className="admin-section-label" style={{marginTop:28}}>Artwork engagement</div>
    <h2>Most-viewed full-screen pieces</h2>
    {recordedViews.length > 0 && <div className="admin-engagement-list"><div className="admin-section-label">Recorded viewer visits · existing gallery data</div>{recordedViews.map((item) => <div className="admin-engagement-row" key={item.artwork_id}><div><b>{item.title}</b><small>{item.count} recorded viewer visits</small></div><strong>{item.count}</strong></div>)}</div>}
    {!setupReady ? <p className="prose">Per-open counts and viewing duration are prepared in this preview, but the separate analytics database migration has not been applied. The visit figures above use the gallery's existing anonymous, 30-minute-deduplicated view records.</p> :
      engagement.length ? <div className="admin-engagement-list">{engagement.map((item) => <div className="admin-engagement-row" key={item.artwork_id}><div><b>{item.title}</b><small>{item.opens} full-view opens · {item.averageSeconds}s average view</small></div><strong>{item.totalSeconds}s</strong></div>)}</div> :
      <p className="prose">No full-view engagement has been recorded yet.</p>}
  </section>;
}
