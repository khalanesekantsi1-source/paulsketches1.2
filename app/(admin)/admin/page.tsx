import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { AdminPage, LoadProblem } from "@/components/admin/admin-page";
import { KeepFresh } from "@/components/admin/keep-fresh";
import { LiveTile } from "@/components/admin/live-visitors";
import { RankedBars } from "@/components/admin/ranked-bars";
import { StatTile } from "@/components/admin/stat-tile";
import { VisitsChart } from "@/components/admin/trend-charts";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { shortDate } from "@/lib/dates";
import { loadAudience } from "@/lib/admin/load-audience";
import { loadQueue, requireAdmin } from "@/lib/admin/session";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Overview");

const DAYS = 30;
const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default async function OverviewPage() {
  const { db, user } = await requireAdmin();
  const [audience, queue, published, approved, latest] = await Promise.all([
    loadAudience(DAYS),
    loadQueue(),
    db.from("artworks").select("id", { count: "exact", head: true }).eq("published", true),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "artist").eq("approved", true),
    db.from("inquiries").select("id,kind,name,message,state,created_at").order("created_at", { ascending: false }).limit(4),
  ]);
  const { today, totals } = audience;
  const errors = [...audience.errors, ...[published, approved, latest].flatMap((answer) => answer.error?.message ?? [])];
  const waiting = [
    { href: "/admin/artworks", count: queue.artworks, text: counted(queue.artworks, "artwork to place", "artworks to place") },
    { href: "/admin/artists", count: queue.artists, text: counted(queue.artists, "artist to approve", "artists to approve") },
    { href: "/admin/community", count: queue.posts, text: counted(queue.posts, "post to read", "posts to read") },
    { href: "/admin/enquiries", count: queue.enquiries, text: counted(queue.enquiries, "enquiry to answer", "enquiries to answer") },
  ].filter((each) => each.count > 0);

  return (
    <AdminPage title="Overview" description={`Hello, ${user.name}. The gallery has ${counted(published.count ?? 0, "piece", "pieces")} by ${counted(approved.count ?? 0, "approved artist", "approved artists")}.`}>
      <KeepFresh />
      <LoadProblem errors={errors} />
      <div className="grid gap-4 md:gap-6">
        <div className="grid grid-cols-2 gap-4 md:gap-6 xl:grid-cols-4">
          <LiveTile />
          <StatTile label="Visits today" value={today.visits.toLocaleString("en")} detail={counted(today.visitors, "unique visitor", "unique visitors")} />
          <StatTile label="Visits in 30 days" value={totals.visits.value.toLocaleString("en")} change={totals.visits.change} days={DAYS} detail="Nothing earlier to compare with" />
          <StatTile label="Artwork views in 30 days" value={totals.views.value.toLocaleString("en")} change={totals.views.change} days={DAYS} detail="Nothing earlier to compare with" />
        </div>

        <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
          <VisitsChart days={audience.visits} startedOn={audience.startedOn} className="xl:col-span-2" />
          <Card className="[--card-spacing:--spacing(5)]">
            <CardHeader>
              <CardTitle className="text-xl font-normal"><h2>Waiting for you</h2></CardTitle>
            </CardHeader>
            <CardContent>
              {waiting.length ? (
                <ul className="-my-1 divide-y">
                  {waiting.map(({ href, text }) => (
                    <li key={href}>
                      <Link href={href} className="group flex min-h-12 items-center justify-between gap-3 py-2 font-medium underline-offset-4 hover:underline">
                        {text}
                        <ArrowRight aria-hidden="true" className="size-4 text-ochre-deep" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-muted-foreground"><Check aria-hidden="true" className="size-4 text-chart-2" />Nothing is waiting. You’re all caught up.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <RankedBars
            title="Most viewed pieces"
            description="In the 3D gallery, last 30 days."
            empty="No piece has been opened in the last 30 days."
            rows={audience.works.filter((work) => work.views).slice(0, 5).map((work) => ({ key: work.id, label: work.title, detail: work.artist, href: "/artwork/" + work.slug, value: work.views }))}
          />
          <Card className="min-w-0 [--card-spacing:--spacing(5)]">
            <CardHeader>
              <CardTitle className="text-xl font-normal"><h2>Latest enquiries</h2></CardTitle>
              <CardDescription>What people have asked most recently.</CardDescription>
              <CardAction><Link href="/admin/enquiries" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-10 md:h-7" })}>See all</Link></CardAction>
            </CardHeader>
            <CardContent>
              {latest.data?.length ? (
                <ul className="-my-3 divide-y">
                  {latest.data.map((enquiry) => (
                    <li key={enquiry.id} className="py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate font-medium">{enquiry.name}</p>
                        <span className="shrink-0 text-xs text-muted-foreground">{shortDate(enquiry.created_at)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-muted-foreground">{enquiry.message || "No message included."}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">No enquiries yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}
