import Link from "next/link";
import { ArtistInitials } from "@/components/site/artist-initials";
import { ArrowLink } from "@/components/site/arrow-link";
import { CommissionButton } from "@/components/site/commission-form";
import { CommunityPosts } from "@/components/site/community-posts";
import { contact } from "@/components/site/nav";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import { Photo } from "@/components/site/photo";
import { WorkImage } from "@/components/site/work-image";
import { POST_FIELDS, type Post } from "@/lib/community";
import { pageMetadata } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

export const metadata = pageMetadata({
  title: "Community",
  description: "New work from Basotho artists as it goes up, the people behind it, and how to take part.",
  path: "/community",
});

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Maseru" });

async function loadCommunity() {
  const db = await createClient();
  if (!db) return { days: [], artists: [] };
  const [artworks, profiles] = await Promise.all([
    db
      .from("artworks")
      .select("id,slug,title,category,medium,image_path,thumb_path,artist_credit,created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(12),
    db
      .from("profiles")
      .select("id,display_name,district")
      .eq("approved", true)
      .in("role", ["artist", "admin"])
      .order("display_name"),
  ]);
  const news = (artworks.data ?? []).map((work) => {
    const path = work.thumb_path || work.image_path;
    return {
      ...work,
      day: day.format(new Date(work.created_at)),
      image: path ? db.storage.from("artworks").getPublicUrl(path).data.publicUrl : null,
    };
  });
  return {
    days: [...Map.groupBy(news, (work) => work.day)],
    artists: (profiles.data ?? []).map((artist) => ({ ...artist, name: artist.display_name?.trim() || "Independent artist" })),
  };
}

/** Posts everyone can read, and the visitor's own while they wait. `authorId` is set for people who may write. */
async function loadPosts() {
  const db = await createClient();
  if (!db) return { posts: [], authorId: null };
  const { data: { user } } = await db.auth.getUser();
  const ask = db.from("community_posts").select(POST_FIELDS).order("created_at", { ascending: false }).limit(30);
  const [{ data }, { data: profile }] = await Promise.all([
    user ? ask.or(`status.eq.approved,author_id.eq.${user.id}`) : ask.eq("status", "approved"),
    user ? db.from("profiles").select("role,approved").eq("id", user.id).maybeSingle() : { data: null },
  ]);
  return {
    posts: ((data ?? []) as unknown as Post[]).map((post) => ({
      ...post,
      picture: post.image_path ? db.storage.from("artworks").getPublicUrl(post.image_path).data.publicUrl : null,
    })),
    authorId: user && (profile?.role === "admin" || profile?.approved) ? user.id : null,
  };
}

export default async function CommunityPage() {
  const [{ days, artists }, { posts, authorId }] = await Promise.all([loadCommunity(), loadPosts()]);
  return (
    <PageShell>
      <PageIntro
        title="Made here, seen everywhere"
        description="New work from Basotho artists as it goes up, and the people who make it."
      />

      <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-20">
        <div className="space-y-16">
          {(posts.length > 0 || authorId) && (
            <section id="updates" aria-labelledby="from-artists" className="scroll-mt-24">
              <h2 id="from-artists" className="mb-8 text-3xl tracking-tight sm:text-4xl">From the artists</h2>
              <CommunityPosts posts={posts} authorId={authorId} />
            </section>
          )}

          <section aria-labelledby="new-work">
            <h2 id="new-work" className="text-3xl tracking-tight sm:text-4xl">New on the walls</h2>
            {days.length ? (
              <div className="mt-8 space-y-10">
                {days.map(([date, works]) => (
                  <section key={date} aria-label={date} className="grid gap-x-8 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <h3 className="pt-4 font-sans text-sm text-muted-foreground">{date}</h3>
                    <ul className="divide-y border-y">
                      {works.map((work) => (
                        <li key={work.id}>
                          <Link href={"/artwork/" + work.slug} className="group flex items-center gap-5 py-4">
                            <span className="relative block h-24 w-20 shrink-0 overflow-hidden rounded-md bg-paper-deep">
                              {work.image && (
                                <WorkImage slug={work.slug}>
                                  <Photo src={work.image} alt="" fill sizes="5rem" className="object-cover" />
                                </WorkImage>
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block font-heading text-2xl leading-tight text-balance group-hover:text-ochre-deep">{work.title}</span>
                              {work.artist_credit && <span className="mt-1 block text-foreground/80">{work.artist_credit}</span>}
                              <span className="block text-sm text-muted-foreground">
                                {[...new Set([work.category, work.medium].filter(Boolean))].join(", ")}
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
                <ArrowLink href="/discover">See the whole collection</ArrowLink>
              </div>
            ) : (
              <p className="mt-6 max-w-md text-muted-foreground">
                Nothing has gone up yet. New work appears here as soon as the gallery approves it.
              </p>
            )}
          </section>
        </div>

        <div className="space-y-14 lg:pt-2">
          {artists.length > 0 && (
            <section aria-labelledby="who">
              <h2 id="who" className="text-2xl tracking-tight">The artists</h2>
              <ul className="mt-4 divide-y border-y">
                {artists.map((artist) => (
                  <li key={artist.id}>
                    <Link href={"/artists/" + artist.id} className="group flex min-h-16 items-center gap-4 py-3">
                      <ArtistInitials name={artist.name} className="size-10 text-base" />
                      <span className="min-w-0">
                        <span className="block font-medium group-hover:text-ochre-deep">{artist.name}</span>
                        {artist.district && <span className="block text-sm text-muted-foreground">{artist.district}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="take-part">
            <h2 id="take-part" className="text-2xl tracking-tight">Take part</h2>
            <div className="mt-4 space-y-6 text-muted-foreground">
              <div>
                <p>Make work in Lesotho? Open an account, set up your profile and send in your first piece. The gallery looks at everything before it goes up.</p>
                <ArrowLink href="/sign-in" className="mt-3">Join as an artist</ArrowLink>
              </div>
              <div>
                <p>Want something made for you? Tell us what you have in mind and we&apos;ll help you find the right artist.</p>
                <div className="mt-3"><CommissionButton /></div>
              </div>
              <div>
                <p>A question, or an event we should know about?</p>
                <ArrowLink href={contact.whatsappHref} external className="mt-3">Message us on WhatsApp</ArrowLink>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  );
}
