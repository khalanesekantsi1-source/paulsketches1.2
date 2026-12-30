"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ask as answerOf } from "@/lib/ask";
import type { Result } from "@/lib/result";

type Save = { key: string; ask: () => Promise<Result<unknown>>; done: string; detail?: string; failed: string };

/** Saves one change at a time, says how it went, and loads the page's lists again. */
export function useSave() {
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [isRefreshing, start] = useTransition();

  async function save({ key, ask, done, detail, failed }: Save): Promise<boolean> {
    if (saving) return false;
    setSaving(key);
    setLast(key);
    const answer = await answerOf(ask());
    setSaving(null);
    if (!answer.ok) {
      toast.error(failed, { description: answer.error });
      return false;
    }
    toast.success(done, detail ? { description: detail } : undefined);
    start(() => router.refresh());
    return true;
  }
  return { save, isBusy: saving !== null || isRefreshing, isSaving: (key: string) => saving === key || (isRefreshing && last === key) };
}
