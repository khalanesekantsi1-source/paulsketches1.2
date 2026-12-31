import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/lib/db";
import { emptyDatabase, makePerson, sql } from "@/lib/testing/database";
import { loadAudience } from "./load-audience";

vi.mock("./session", () => ({ requireAdmin: async () => ({}) }));
beforeEach(emptyDatabase);

const visits = (count: number, daysAgo: number) =>
  sql(`insert into public.site_visits (visitor_key, session_key, entry_path, created_at)
    select lpad(i::text, 36, '0'), gen_random_uuid()::text, '/gallery', now() - make_interval(days => $2) from generate_series(1, $1::int) i`, [count, daysAgo]);

test("visits, views and looks are counted beside the days before", async () => {
  const artist = await makePerson();
  const { id } = await db().artworks.create({ data: { artist_id: artist.id, title: "Hills", slug: "hills", image_path: "a.jpeg", artist_credit: "Lerato" } });
  await visits(3, 0);
  await visits(2, 8);
  await visits(1, 20);
  await db().art_views.create({ data: { artwork_id: id, viewer_key: "a-viewer-key-1234" } });
  await db().artwork_engagement_events.create({ data: { artwork_id: id, session_key: "a-session-key-1234", duration_ms: 4000 } });
  await db().art_searches.create({ data: { query: " Hills " } });

  const audience = await loadAudience(7);
  expect(audience).toMatchObject({
    isCut: false,
    today: { visits: 3, visitors: 3 },
    totals: { visits: { value: 3, change: 50 }, views: { value: 1, change: null }, averageMs: { value: 4000 } },
    works: [{ id, title: "Hills", slug: "hills", artist: "Lerato", views: 1, looks: 1, averageMs: 4000 }],
    entries: [{ name: "3D gallery", count: 3 }],
    searches: [{ name: "hills", count: 1 }],
  });
});

test("a very long history is cut short, and says so", async () => {
  await visits(20_000, 0);
  expect(await loadAudience(7)).toMatchObject({ isCut: false, totals: { visits: { value: 20_000 } } });
  await visits(1, 0);
  expect(await loadAudience(7)).toMatchObject({ isCut: true, totals: { visits: { value: 20_000 } } });
});
