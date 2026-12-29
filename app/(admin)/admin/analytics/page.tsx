import { AdminPage, LoadProblem } from "@/components/admin/admin-page";
import { KeepFresh } from "@/components/admin/keep-fresh";
import { LiveCard } from "@/components/admin/live-visitors";
import { RangePicker } from "@/components/admin/range-picker";
import { RankedBars } from "@/components/admin/ranked-bars";
import { StatTile } from "@/components/admin/stat-tile";
import { ViewsChart, VisitsChart } from "@/components/admin/trend-charts";
import { seconds } from "@/lib/admin/analytics";
import { loadAudience } from "@/lib/admin/load-audience";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Analytics");

const RANGES = [7, 30, 90] as const;
const SHOWN = 8;

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const asked = Number((await searchParams).days);
  const days = RANGES.find((range) => range === asked) ?? 30;
  const { errors, isCut, startedOn, totals, visits, views, works, entries, searches } = await loadAudience(days);
  const looked = works.filter((work) => work.looks).sort((a, b) => b.averageMs - a.averageMs);

  return (
    <AdminPage title="Analytics" actions={<RangePicker days={days} ranges={RANGES} />}>
      <KeepFresh />
      <LoadProblem errors={errors} />
      {isCut && <p className="mb-6 rounded-lg border bg-card px-4 py-3 text-sm">There is more here than can be added up at once, so the latest days may be missing. Choose a shorter period.</p>}

      <div className="grid gap-4 md:gap-6">
        <div className="grid grid-cols-2 gap-4 md:gap-6 xl:grid-cols-4">
          <StatTile label="Visits" value={totals.visits.value.toLocaleString("en")} change={totals.visits.change} days={days} detail={`Last ${days} days`} />
          <StatTile label="Unique visitors" value={totals.visitors.value.toLocaleString("en")} change={totals.visitors.change} days={days} detail={`Last ${days} days`} />
          <StatTile label="Artwork views" value={totals.views.value.toLocaleString("en")} change={totals.views.change} days={days} detail={`Last ${days} days`} />
          <StatTile label="Average look at a piece" value={totals.averageMs.value ? seconds(totals.averageMs.value) : "–"} change={totals.averageMs.change} days={days} detail={totals.averageMs.value ? `Last ${days} days` : "Nothing timed yet"} />
        </div>

        <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
          <VisitsChart days={visits} startedOn={startedOn} className="xl:col-span-2" />
          <LiveCard />
        </div>

        <ViewsChart days={views} />

        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <RankedBars
            title="Most viewed pieces"
            description="How many times each was opened in the 3D gallery."
            empty="No piece has been opened in this period."
            rows={works.filter((work) => work.views).slice(0, SHOWN).map((work) => ({ key: work.id, label: work.title, detail: work.artist, href: "/artwork/" + work.slug, value: work.views }))}
          />
          <RankedBars
            title="Looked at the longest"
            description="The average time each stayed open."
            empty="No piece has been timed in this period."
            rows={looked.slice(0, SHOWN).map((work) => ({ key: work.id, label: work.title, detail: work.looks === 1 ? "1 look" : `${work.looks} looks`, href: "/artwork/" + work.slug, value: work.averageMs, text: seconds(work.averageMs) }))}
          />
          <RankedBars
            title="Where visits begin"
            description="The first page people open."
            empty="No visits were counted in this period."
            rows={entries.map(({ name, count }) => ({ key: name, label: name, value: count }))}
          />
          <RankedBars
            title="What people search for"
            description="Searches on the Discover page."
            empty="Nobody has searched in this period."
            rows={searches.map(({ name, count }) => ({ key: name, label: name, value: count }))}
          />
        </div>

        <p className="max-w-3xl text-sm text-muted-foreground">
          A visit is one browser tab in one day. Unique visitors are told apart by a random key kept in their browser, so someone who uses two
          devices counts twice. Administrators and search engines aren’t counted, and neither is the staging site.
        </p>
      </div>
    </AdminPage>
  );
}
