"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { isBot, isCounted, lesothoDay, LIVE_CHANNEL, sectionOf } from "@/lib/audience";
import { isAdministrator } from "@/lib/supabase/is-administrator";

/** The gallery needs a phone's full attention first. */
const WAIT_MS = 3000;
const ALREADY_SAVED = "23505";

/** One visit for each tab, each day. A random key tells browsers apart without saying who anyone is. */
async function saveVisit(db: SupabaseClient, path: string) {
  const mark = "ps-site-visit-session:" + lesothoDay(new Date());
  if (sessionStorage.getItem(mark)) return;
  const visitor = localStorage.getItem("ps-site-visit-visitor") ?? crypto.randomUUID();
  localStorage.setItem("ps-site-visit-visitor", visitor);
  const session = crypto.randomUUID();
  sessionStorage.setItem(mark, session);
  const { error } = await db.from("site_visits").insert({ visitor_key: visitor, session_key: session, entry_path: path.slice(0, 200) });
  if (error && error.code !== ALREADY_SAVED) sessionStorage.removeItem(mark);
}

/** Counts visits for the admin dashboard, and says which part of the site is open right now. Only on the real site. */
export function Audience() {
  const path = usePathname();
  const pathRef = useRef(path);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const announce = () => {
    const channel = channelRef.current;
    const section = sectionOf(pathRef.current);
    if (!channel) return;
    if (document.hidden || !section) channel.untrack();
    else channel.track({ section });
  };

  useEffect(() => {
    pathRef.current = path;
    announce();
  }, [path]);

  useEffect(() => {
    if (!isCounted(window.location.hostname) || isBot(navigator.userAgent)) return;
    let stopped = false;
    let clean = () => {};
    const start = async () => {
      const { createClient } = await import("@/lib/supabase/client");
      const db = createClient();
      if (!db || (await isAdministrator(db)) || stopped) return;

      const channel = db.channel(LIVE_CHANNEL, { config: { presence: { key: crypto.randomUUID() } } });
      channel.subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        channelRef.current = channel;
        announce();
      });
      const leave = () => void channel.untrack();
      document.addEventListener("visibilitychange", announce);
      window.addEventListener("pagehide", leave);
      clean = () => {
        channelRef.current = null;
        document.removeEventListener("visibilitychange", announce);
        window.removeEventListener("pagehide", leave);
        db.removeChannel(channel);
      };
      if (sectionOf(pathRef.current)) await saveVisit(db, pathRef.current);
    };
    // Counting must never get in a visitor's way.
    const timer = setTimeout(() => start().catch(() => {}), WAIT_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clean();
    };
  }, []);

  return null;
}
