import { lesothoDay } from "@/lib/audience";

const DAY_MS = 86_400_000;

/** The last so many days in Lesotho, oldest first, ending today. */
export const lastDays = (count: number, now = new Date()) =>
  Array.from({ length: count }, (_, i) => lesothoDay(new Date(now.getTime() - (count - 1 - i) * DAY_MS)));

/** Lesotho is two hours ahead all year round. */
export const startOf = (day: string) => new Date(day + "T00:00:00+02:00").toISOString();

type Dated = { created_at: string };
const byDay = <Row extends Dated>(rows: Row[]) => Map.groupBy(rows, (row) => lesothoDay(row.created_at));

/** `since` is the first day anything was counted. Earlier days are unknown rather than empty. */
const isKnown = (day: string, since: string | null) => since !== null && day >= since;

export type VisitDay = { day: string; visits: number | null; visitors: number | null };
export function visitsPerDay(rows: (Dated & { visitor_key: string })[], days: string[], since: string | null): VisitDay[] {
  const groups = byDay(rows);
  return days.map((day) => {
    if (!isKnown(day, since)) return { day, visits: null, visitors: null };
    const own = groups.get(day) ?? [];
    return { day, visits: own.length, visitors: new Set(own.map((row) => row.visitor_key)).size };
  });
}

export type CountDay = { day: string; count: number | null };
export function perDay(rows: Dated[], days: string[], since: string | null): CountDay[] {
  const groups = byDay(rows);
  return days.map((day) => ({ day, count: isKnown(day, since) ? (groups.get(day)?.length ?? 0) : null }));
}

/** Percent more or less than before, or null when there is nothing fair to compare with. */
export const change = (current: number, before: number | null) => (before ? Math.round(((current - before) / before) * 100) : null);

type Work = { id: string; title: string; slug: string; artist_credit: string | null };
export type TopWork = { id: string; title: string; slug: string; artist: string | null; views: number; looks: number; averageMs: number };
export function topWorks(works: Work[], views: { artwork_id: string }[], looks: { artwork_id: string; duration_ms: number }[]): TopWork[] {
  const viewed = Map.groupBy(views, (view) => view.artwork_id);
  const looked = Map.groupBy(looks, (look) => look.artwork_id);
  return works
    .map((work) => {
      const own = looked.get(work.id) ?? [];
      const total = own.reduce((sum, look) => sum + look.duration_ms, 0);
      return {
        id: work.id,
        title: work.title,
        slug: work.slug,
        artist: work.artist_credit,
        views: viewed.get(work.id)?.length ?? 0,
        looks: own.length,
        averageMs: own.length ? Math.round(total / own.length) : 0,
      };
    })
    .filter((work) => work.views || work.looks)
    .sort((a, b) => b.views - a.views || b.looks - a.looks);
}

export type Ranked = { name: string; count: number };
/** How often each name appears, the most frequent first. */
export const rank = (names: string[]): Ranked[] =>
  [...Map.groupBy(names, (name) => name)].map(([name, same]) => ({ name, count: same.length })).sort((a, b) => b.count - a.count);

export function seconds(ms: number): string {
  const all = Math.round(ms / 1000);
  if (all < 60) return `${all} s`;
  return `${Math.floor(all / 60)} min${all % 60 ? ` ${all % 60} s` : ""}`;
}
