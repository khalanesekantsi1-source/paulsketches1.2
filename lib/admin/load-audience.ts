import { lesothoDay, sectionOf } from "@/lib/audience";
import { dated } from "@/lib/dates";
import { db } from "@/lib/db";
import { change, lastDays, perDay, rank, startOf, topWorks, visitsPerDay } from "./analytics";
import { requireAdmin } from "./session";

/** More than this can't be added up for one page. */
const MOST_ROWS = 20_000;

const visitorsIn = (rows: { visitor_key: string }[]) => new Set(rows.map((row) => row.visitor_key)).size;
const average = (looks: { duration_ms: number }[]) => (looks.length ? looks.reduce((sum, look) => sum + look.duration_ms, 0) / looks.length : 0);

/** Everything the dashboard says about visitors over the last so many days, beside the same number of days before. */
export async function loadAudience(count: number) {
  await requireAdmin();
  const both = lastDays(count * 2);
  const days = both.slice(count);
  const from = startOf(both[0]);
  const middle = startOf(days[0]);

  const recent = { where: { created_at: { gte: from } }, orderBy: { created_at: "asc" }, take: MOST_ROWS + 1 } as const;
  const upToMost = <Row extends { created_at: Date }>(found: Row[]) => ({ rows: found.slice(0, MOST_ROWS).map(dated), isCut: found.length > MOST_ROWS });
  const first = { select: { created_at: true }, orderBy: { created_at: "asc" } } as const;
  const dayOf = (row: { created_at: Date } | null) => row && lesothoDay(row.created_at);

  const [visits, views, looks, searches, works, visitsSince, viewsSince, looksSince] = await Promise.all([
    db().site_visits.findMany({ ...recent, select: { visitor_key: true, entry_path: true, created_at: true } }).then(upToMost),
    db().art_views.findMany({ ...recent, select: { artwork_id: true, created_at: true } }).then(upToMost),
    db().artwork_engagement_events.findMany({ ...recent, select: { artwork_id: true, duration_ms: true, created_at: true } }).then(upToMost),
    db().art_searches.findMany({ ...recent, select: { query: true, created_at: true } }).then(upToMost),
    db().artworks.findMany({ select: { id: true, title: true, slug: true, artist_credit: true } }),
    db().site_visits.findFirst(first).then(dayOf),
    db().art_views.findFirst(first).then(dayOf),
    db().artwork_engagement_events.findFirst(first).then(dayOf),
  ]);

  const split = <Row extends { created_at: string }>(rows: Row[]) => ({
    now: rows.filter((row) => row.created_at >= middle),
    before: rows.filter((row) => row.created_at < middle),
  });
  const visit = split(visits.rows), view = split(views.rows), look = split(looks.rows), search = split(searches.rows);
  /** A number to compare with, where that whole period was counted. */
  const earlier = (since: string | null, value: number) => (since && since <= both[0] ? value : null);

  const today = days.slice(-1);
  const [day] = visitsPerDay(visit.now, today, visitsSince);
  return {
    isCut: [visits, views, looks, searches].some((each) => each.isCut),
    /** The first day visits were counted, when that falls inside the period shown. */
    startedOn: visitsSince && visitsSince > days[0] ? visitsSince : null,
    today: { visits: day.visits ?? 0, visitors: day.visitors ?? 0 },
    totals: {
      visits: { value: visit.now.length, change: change(visit.now.length, earlier(visitsSince, visit.before.length)) },
      visitors: { value: visitorsIn(visit.now), change: change(visitorsIn(visit.now), earlier(visitsSince, visitorsIn(visit.before))) },
      views: { value: view.now.length, change: change(view.now.length, earlier(viewsSince, view.before.length)) },
      averageMs: { value: average(look.now), change: change(average(look.now), earlier(looksSince, average(look.before))) },
    },
    visits: visitsPerDay(visit.now, days, visitsSince),
    views: perDay(view.now, days, viewsSince),
    works: topWorks(works, view.now, look.now),
    entries: rank(visit.now.map((row) => sectionOf(row.entry_path) ?? "Other pages")),
    searches: rank(search.now.map((row) => row.query.trim().toLowerCase())).slice(0, 10),
  };
}
