import Link from "next/link";
import { MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import { ArtistInitials } from "@/components/site/artist-initials";
import { buttonVariants } from "@/components/ui/button";

export default async function ArtistsPage() {
  const db = await createClient();
  let artists: any[] = [];
  if (db) {
    const { data } = await db
      .from("profiles")
      .select("id,display_name,bio,district,mediums,art_forms,instagram,website,role")
      .eq("approved", true)
      .in("role", ["artist", "admin"])
      .order("display_name");
    artists = data || [];
  }

  return (
    <PageShell>
      <PageIntro
        title="Meet the artists"
        description="The people and practices behind the collection. Every profile here belongs to an artist approved by the gallery."
      />

      {artists.length ? (
        <ul className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {artists.map((artist) => {
            const name = artist.display_name || "Independent artist";
            const forms = [...new Set([...(artist.art_forms || []), ...(artist.mediums || [])])] as string[];
            return (
              <li key={artist.id} className="bg-card">
                <Link
                  href={"/artists/" + artist.id}
                  className="flex h-full flex-col gap-4 p-6 transition-colors hover:bg-paper sm:p-7"
                >
                  <div className="flex items-center gap-4">
                    <ArtistInitials name={name} className="size-12 text-lg" />
                    <div className="min-w-0">
                      <h2 className="truncate text-2xl leading-tight">{name}</h2>
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        {artist.district ? artist.district + ", Lesotho" : "Lesotho"}
                      </p>
                    </div>
                  </div>
                  {artist.bio && <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{artist.bio}</p>}
                  {forms.length > 0 && (
                    <p className="mt-auto text-sm text-foreground/80">{forms.slice(0, 4).join(", ")}</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-16 text-center">
          <h2 className="text-3xl">Artist profiles are on their way</h2>
          <p className="mx-auto mt-3 max-w-md text-muted-foreground">
            Profiles appear here once the gallery approves them. If you make work in Lesotho, you can apply today.
          </p>
          <Link href="/sign-in" className={buttonVariants({ size: "lg", className: "mt-7" })}>Join as an artist</Link>
        </div>
      )}
    </PageShell>
  );
}
