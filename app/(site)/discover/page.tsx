import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import { ArtworkCard } from "@/components/site/artwork-card";
import { ArrowLink } from "@/components/site/arrow-link";
import { artForms } from "@/lib/artwork";
import { pageMetadata } from "@/lib/seo";

function EmptyCollection({ filtered }: { filtered: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-16 text-center sm:px-12">
      <h2 className="text-3xl">{filtered ? "Nothing matches those filters" : "The collection is just beginning"}</h2>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">
        {filtered
          ? "Try a different title or material, or clear the filters to see everything."
          : "Approved work appears here and in the 3D gallery. Artists can submit pieces from their studio."}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-5">
        {filtered ? (
          <Link href="/discover" className={buttonVariants({ size: "lg" })}>Clear filters</Link>
        ) : (
          <Link href="/studio" className={buttonVariants({ size: "lg" })}>Submit your work</Link>
        )}
        {filtered && <ArrowLink href="/studio">Are you an artist? Submit your work</ArrowLink>}
      </div>
    </div>
  );
}

type PageProps = { searchParams: Promise<{ q?: string; category?: string; medium?: string }> };

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { q, category, medium } = await searchParams;
  const page = pageMetadata({
    title: "Discover Basotho art",
    description: "Browse original work by Basotho artists. Search by title, art form or material, see sizes and prices, and ask about a piece directly.",
    path: "/discover",
  });
  // Endless mixtures of the same pieces aren't worth finding.
  return q || category || medium ? { ...page, title: "Search the collection", alternates: null, robots: { index: false } } : page;
}

export default async function DiscoverPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = (params.q || "").trim().slice(0, 120);
  const category = params.category || "";
  const medium = params.medium || "";
  const hasFilters = Boolean(query || category || medium);
  const db = await createClient();
  let rows: any[] = [];

  if (db) {
    if (query) await db.from("art_searches").insert({ query, category: category || null });
    let q = db
      .from("artworks")
      .select("id,title,slug,category,medium,description,image_path,thumb_path,status,artist_id,artist_credit,price_amount,currency")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(60);

    if (query) q = q.ilike("title", "%" + query + "%");
    if (category) q = q.eq("category", category);
    if (medium) q = q.ilike("medium", "%" + medium + "%");
    const { data } = await q;
    rows = data || [];
  }

  return (
    <PageShell>
      <PageIntro
        title="Discover the collection"
        description="Paintings, drawings, sculpture, textiles, ceramics, photography, digital art and more, all by Basotho artists."
      />

      <form
        action="/discover"
        role="search"
        className="mb-10 grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
      >
        <label className="sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Search artworks</span>
          <Input name="q" type="search" placeholder="Search by title" defaultValue={query} className="h-11 bg-background" />
        </label>
        <label>
          <span className="sr-only">Art form</span>
          <NativeSelect name="category" defaultValue={category} className="h-11 w-full bg-background">
            <NativeSelectOption value="">All art forms</NativeSelectOption>
            {artForms.map((item) => <NativeSelectOption key={item} value={item}>{item}</NativeSelectOption>)}
          </NativeSelect>
        </label>
        <label>
          <span className="sr-only">Material or medium</span>
          <Input name="medium" placeholder="Material, e.g. clay or wool" defaultValue={medium} className="h-11 bg-background" />
        </label>
        <Button type="submit" size="lg" className="sm:col-span-2 lg:col-span-1">
          <Search data-icon="inline-start" />
          Search
        </Button>
      </form>

      {hasFilters && (
        <div className="-mt-4 mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span>
            {rows.length} {rows.length === 1 ? "result" : "results"}
            {query ? <> for “<span className="text-foreground">{query}</span>”</> : null}
          </span>
          <Link href="/discover" className="underline underline-offset-4 hover:text-foreground">Clear filters</Link>
        </div>
      )}

      {rows.length > 0 ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((artwork, index) => {
            const path = artwork.thumb_path || artwork.image_path;
            const image = path && db ? db.storage.from("artworks").getPublicUrl(path).data.publicUrl : null;
            const price =
              artwork.status === "available" && artwork.price_amount != null
                ? (artwork.currency || "LSL") + " " + Number(artwork.price_amount).toLocaleString("en")
                : null;
            return (
              <ArtworkCard
                key={artwork.id}
                priority={index < 4}
                work={{
                  id: artwork.id,
                  slug: artwork.slug,
                  title: artwork.title,
                  image,
                  artist: artwork.artist_credit,
                  detail: [artwork.category, artwork.medium].filter(Boolean).join(", "),
                  status: artwork.status,
                  price,
                }}
              />
            );
          })}
        </div>
      ) : (
        <EmptyCollection filtered={hasFilters} />
      )}
    </PageShell>
  );
}
