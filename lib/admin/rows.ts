const PAGE = 1000;
const MOST_PAGES = 20;

type Answer = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;

/** Supabase hands out at most a thousand rows at a time, and says nothing about the rest. */
export async function allRows<Row>(ask: (from: number, to: number) => Answer): Promise<{ rows: Row[]; error: string | null; isCut: boolean }> {
  const rows: Row[] = [];
  for (let page = 0; page < MOST_PAGES; page++) {
    const { data, error } = await ask(page * PAGE, (page + 1) * PAGE - 1);
    if (error) return { rows, error: error.message, isCut: false };
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < PAGE) return { rows, error: null, isCut: false };
  }
  return { rows, error: null, isCut: true };
}
