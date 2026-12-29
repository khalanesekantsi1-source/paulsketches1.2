import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Tile } from "@/lib/artists";
import { cn } from "@/lib/utils";
import { ArtistInitials } from "./artist-initials";
import { Photo } from "./photo";
import { WorkImage } from "./work-image";

export type ArtistTileData = {
  id: string;
  name: string;
  district: string | null;
  bio: string | null;
  forms: string[];
  works: number;
  /** One of their own works. */
  work: { slug: string; title: string; image: string } | null;
};

const NARROW: Record<string, string> = { "2,2": "col-span-2 row-span-2", "1,2": "row-span-2", "1,1": "" };
const WIDE: Record<string, string> = {
  "4,2": "lg:col-span-4",
  "2,2": "lg:col-span-2 lg:row-span-2",
  "1,2": "lg:col-span-1 lg:row-span-2",
  "1,1": "lg:col-span-1 lg:row-span-1",
};

/** One of an artist's works over a caption like the ones beside work in the gallery, with the artist's disc where they meet. */
export function ArtistTile({ artist, tile, eager }: { artist: ArtistTileData; tile: Tile; eager?: boolean }) {
  const { work } = artist;
  const big = tile.wide[0] > 1;
  const small = tile.wide[1] === 1;
  const share = tile.wide[0] * 25;
  return (
    <li className={cn("min-w-0", NARROW[tile.narrow.join()], WIDE[tile.wide.join()], tile.right && "lg:col-start-3")}>
      <Link
        href={"/artists/" + artist.id}
        className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card outline-offset-4 transition-colors hover:border-ochre/60"
      >
        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#e6d9c0]">
          {work ? (
            <WorkImage slug={work.slug}>
              <Photo
                src={work.image}
                alt={`${work.title}, by ${artist.name}`}
                fill
                sizes={`(min-width: 80rem) ${share * 0.76}rem, (min-width: 64rem) ${share}vw, ${tile.narrow[0] * 50}vw`}
                loading={eager ? "eager" : "lazy"}
                className="object-cover object-[50%_12%] transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            </WorkImage>
          ) : (
            <div aria-hidden="true" className="absolute inset-0 bg-[url(/gallery/litema.webp)] bg-size-[7rem] opacity-35 mix-blend-multiply" />
          )}
        </div>
        <div className={cn("relative px-4 pb-4", big && "sm:flex sm:gap-5 sm:px-6 sm:pb-5")}>
          <ArtistInitials
            name={artist.name}
            className={cn("-mt-6 size-12 border-2 border-card text-lg", big && "sm:-mt-8 sm:size-24 sm:border-4 sm:text-4xl")}
          />
          <div className={cn("mt-2 min-w-0 flex-1", big && "sm:mt-4")}>
            <h2 className={cn("line-clamp-2 text-xl leading-tight wrap-anywhere", big && "sm:text-3xl", small && "max-lg:line-clamp-1")}>{artist.name}</h2>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{artist.district ? artist.district + ", Lesotho" : "Lesotho"}</span>
            </p>
            <div className={cn("text-sm", small && "max-lg:hidden")}>
              {big && artist.bio && <p className="mt-2 line-clamp-2 max-sm:hidden max-w-prose leading-relaxed text-muted-foreground">{artist.bio}</p>}
              {artist.forms.length > 0 && !small && <p className="mt-1.5 line-clamp-1 text-foreground/80">{artist.forms.slice(0, 3).join(", ")}</p>}
              <p className="mt-1 text-ochre-deep">
                {artist.works ? `${artist.works} ${artist.works === 1 ? "piece" : "pieces"} in the collection` : "No published work yet"}
              </p>
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
}
