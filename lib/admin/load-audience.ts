import { lesothoDay, sectionOf } from "@/lib/audience";
import { change, lastDays, perDay, rank, startOf, topWorks, visitsPerDay } from "./analytics";
import { allRows } from "./rows";
import { requireAdmin } from "./session";

type Visit = { visitor_key: string; entry_path: string; created_at: string };
type View = { artwork_id: string; created_at: string };
type Look = View & { duration_ms: number };
type Work = { id: string; title: string; slug: string; artist_credit: string | null; category: string | null };

const visitorsIn = (rows: Visit[]) => new Set(rows.map((row) => row.visitor_key)).size;
const average = (looks: Look[]) => (looks.length ? looks.reduce((sum, look) => sum + look.duration_ms, 0) / looks.length : 0);

/** Everything the dashboard says about visitors over the last so many days, beside the same number of days before. */
export async function loadAudience(count: number) {
  const { db } = await requireAdmin();
  const both = lastDays(count * 2);
  const days = both.slice(count);
  const from = startOf(both[0]);
  const middle = startOf(days[0]);

  const recent = <Row>(table: string, fields: string) =>
    allRows<Row>((first, last) => db.from(table).select(fields).gte("created_at", from).order("created_at").order("id").range(first, last));
  const firstDay = async (table: string) => {
    const { data } = await db.from(table).select("created_at").order("created_at").limit(1).maybeSingle();
    return data ? lesothoDay(data.created_at) : null;
  };
  const [visits, views, looks, searches, works, visitsSince, viewsSince, looksSince] = await Promise.all([
    recent<Visit>("site_visits", "visitor_key,entry_path,created_at"),
    recent<View>("art_views", "artwork_id,created_at"),
    recent<Look>("artwork_engagement_events", "artwork_id,duration_ms,created_at"),
    recent<{ query: string; created_at: string }>("art_searches", "query,created_at"),
    allRows<Work>((first, last) => db.from("artworks").select("id,title,slug,artist_credit,category").order("id").range(first, last)),
    firstDay("site_visits"),
    firstDay("art_views"),
    firstDay("artwork_engagement_events"),
  ]);

  // Timestamps come back written differently, so they are compared as times.
  const cut = Date.parse(middle);
  const split = <Row extends { created_at: string }>(rows: Row[]) => ({
    now: rows.filter((row) => Date.parse(row.created_at) >= cut),
    before: rows.filter((row) => Date.parse(row.created_at) < cut),
  });
  const visit = split(visits.rows), view = split(views.rows), look = split(looks.rows), search = split(searches.rows);
  /** A number to compare with, where that whole period was counted. */
  const earlier = (since: string | null, value: number) => (since && since <= both[0] ? value : null);

  const today = days.slice(-1);
  const [day] = visitsPerDay(visit.now, today, visitsSince);
  return {
    errors: [...new Set([visits, views, looks, searches, works].flatMap((each) => each.error ?? []))],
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
    works: topWorks(works.rows, view.now, look.now),
    entries: rank(visit.now.map((row) => sectionOf(row.entry_path) ?? "Other pages")),
    searches: rank(search.now.map((row) => row.query.trim().toLowerCase())).slice(0, 10),
  };
}
