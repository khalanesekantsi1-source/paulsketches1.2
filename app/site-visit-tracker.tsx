"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function lesothoDateKey() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Maseru",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}

export default function SiteVisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;

    async function recordVisit() {
      // Only the public production domains should contribute to audience totals.
      const productionHosts = ["paulsketches12.vercel.app", "paulsketches12-pauls-sketches.vercel.app"];
      if (!productionHosts.includes(window.location.hostname)) return;

      const db = createClient();
      if (!db) return;

      const { data: { user } } = await db.auth.getUser();
      if (cancelled) return;

      // Keep administrator activity out of the public audience figures.
      if (user) {
        const { data: profile, error: profileError } = await db
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();
        if (cancelled || profileError || profile?.role === "admin") return;
      }

      const dayKey = lesothoDateKey();
      const sessionStorageKey = "ps-site-visit-session:" + dayKey;
      if (sessionStorage.getItem(sessionStorageKey)) return;

      let visitorKey = localStorage.getItem("ps-site-visit-visitor");
      if (!visitorKey) {
        visitorKey = crypto.randomUUID();
        localStorage.setItem("ps-site-visit-visitor", visitorKey);
      }

      const sessionKey = crypto.randomUUID();
      sessionStorage.setItem(sessionStorageKey, sessionKey);

      const { error } = await db.from("site_visits").insert({
        visitor_key: visitorKey,
        session_key: sessionKey,
        entry_path: (pathname || "/").slice(0, 200),
      });

      if (error && error.code !== "23505") {
        sessionStorage.removeItem(sessionStorageKey);
      }
    }

    void recordVisit().catch(() => {
      // Analytics must never interrupt the visitor's browsing experience.
    });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return null;
}
