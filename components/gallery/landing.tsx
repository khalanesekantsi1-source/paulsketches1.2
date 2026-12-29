import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ArrowLink } from "@/components/site/arrow-link";
import { ArtworkCard, type ArtworkCardData } from "@/components/site/artwork-card";
import { CommissionButton } from "@/components/site/commission-form";
import { contact } from "@/components/site/nav";
import { buttonVariants } from "@/components/ui/button";

export type LandingArtist = { id: string; name: string };

export function EnterGalleryButton() {
  return (
    <Link href="/gallery" className={buttonVariants({ size: "lg" })}>
      Enter the gallery
      <ArrowUpRight data-icon="inline-end" />
    </Link>
  );
}

function Hero() {
  return (
    <section className="pointer-events-none relative flex min-h-[calc(100svh-4rem)] flex-col justify-end bg-linear-to-t from-paper via-paper/60 via-35% to-transparent to-70% md:bg-linear-to-tr md:via-paper/40 md:to-60%">
      <div className="mx-auto w-full max-w-7xl px-5 pb-12 sm:px-8 md:pb-20 short:pb-6">
        <h1 className="arrive max-w-xl text-5xl leading-none tracking-tight sm:text-6xl md:text-7xl short:text-4xl">Walk into the work</h1>
        <p className="arrive [--turn:1] mt-5 max-w-md text-foreground/80 sm:text-lg short:mt-3 short:max-w-xs short:text-base">
          Original work by Basotho artists across many forms, materials and traditions.
        </p>
        <div className="arrive [--turn:2] pointer-events-auto mt-8 flex w-fit short:mt-5 flex-wrap items-center gap-x-6 gap-y-4">
          <EnterGalleryButton />
          <ArrowLink href="/discover">Browse the collection</ArrowLink>
        </div>
      </div>
    </section>
  );
}

export function Landing({ works, artists }: { works: ArtworkCardData[]; artists: LandingArtist[] }) {
  return (
    <main className="flex-1">
      <Hero />
      {/* Overlaps the hero slightly: where the two meet part-way through a pixel, the 3D view would show as a line. */}
      <div className="relative -mt-px bg-paper">
        <div className="mx-auto w-full max-w-7xl space-y-20 px-5 py-16 sm:px-8 md:space-y-28 md:py-24">
          {works.length > 0 && (
            <section aria-labelledby="on-the-walls" className="settle">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <h2 id="on-the-walls" className="text-3xl tracking-tight sm:text-4xl">On the walls now</h2>
                <ArrowLink href="/discover">See the whole collection</ArrowLink>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
                {works.map((work) => <ArtworkCard key={work.id} work={work} />)}
              </div>
            </section>
          )}

          {artists.length > 0 && (
            <section aria-labelledby="the-artists" className="settle grid gap-6 md:grid-cols-[1fr_2fr]">
              <h2 id="the-artists" className="text-3xl tracking-tight sm:text-4xl">The artists</h2>
              <ul className="divide-y border-y">
                {artists.map((artist) => (
                  <li key={artist.id}>
                    <Link
                      href={"/artists/" + artist.id}
                      className="group flex items-center justify-between gap-4 py-4 font-heading text-2xl hover:text-ochre-deep"
                    >
                      {artist.name}
                      <ArrowUpRight aria-hidden="true" className="size-5 shrink-0 text-ochre" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="commission" className="settle grid gap-6 md:grid-cols-[1fr_2fr]">
            <h2 id="commission" className="text-3xl tracking-tight sm:text-4xl">Commission a piece</h2>
            <div>
              <p className="max-w-xl text-lg text-muted-foreground">
                Have something in mind? Tell us about it and we&apos;ll help you find the right artist.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
                <CommissionButton />
                <a href={contact.whatsappHref} target="_blank" rel="noreferrer" className={buttonVariants({ size: "lg", variant: "outline" })}>
                  Message us on WhatsApp
                  <ArrowUpRight data-icon="inline-end" className="text-ochre" />
                </a>
                <ArrowLink href={"mailto:" + contact.email}>{contact.email}</ArrowLink>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
