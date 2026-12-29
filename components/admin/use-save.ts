"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

type Answer = PromiseLike<{ data: unknown; error: { message: string } | null }>;
type Save = { key: string; ask: (db: SupabaseClient) => Answer; done: string; detail?: string; failed: string };

/** Saves one change at a time, says how it went, and loads the page's lists again. */
export function useSave() {
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [isRefreshing, start] = useTransition();

  async function save({ key, ask, done, detail, failed }: Save): Promise<boolean> {
    const db = createClient();
    if (!db || saving) return false;
    setSaving(key);
    setLast(key);
    try {
      const { data, error } = await ask(db);
      if (error || !data) {
        toast.error(failed, { description: error?.message ?? "Nothing was changed. Refresh the page and try again." });
        return false;
      }
      toast.success(done, detail ? { description: detail } : undefined);
      start(() => router.refresh());
      return true;
    } catch {
      toast.error(failed, { description: "Check your connection and try again." });
      return false;
    } finally {
      setSaving(null);
    }
  }
  return { save, isBusy: saving !== null || isRefreshing, isSaving: (key: string) => saving === key || (isRefreshing && last === key) };
}
