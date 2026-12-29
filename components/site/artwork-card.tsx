import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Photo } from "./photo";
import { WorkImage } from "./work-image";

export type ArtworkCardData = {
  id: string;
  slug: string;
  title: string;
  image: string | null;
  artist?: string | null;
  detail?: string | null;
  status?: string | null;
  price?: string | null;
};

const statusLabel: Record<string, string> = { sold: "Sold", reserved: "Reserved" };

/** An artwork shown like a museum label: image first, then title, artist and medium. */
export function ArtworkCard({ work, priority = false }: { work: ArtworkCardData; priority?: boolean }) {
  const flag = work.status ? statusLabel[work.status] : undefined;
  return (
    <article className="group">
      <Link
        href={"/artwork/" + work.slug}
        className="relative block aspect-[4/5] overflow-hidden rounded-md bg-paper-deep outline-offset-4"
      >
        {work.image ? (
          <WorkImage slug={work.slug}>
            <Photo
              src={work.image}
              alt={work.title}
              fill
              sizes="(min-width: 64rem) 20rem, (min-width: 40rem) 45vw, 90vw"
              loading={priority ? "eager" : "lazy"}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </WorkImage>
        ) : (
          <span className="grid size-full place-items-center font-heading text-lg italic text-muted-foreground">
            Image coming soon
          </span>
        )}
        {flag && (
          <Badge variant="secondary" className="absolute top-3 left-3 bg-card/95">
            {flag}
          </Badge>
        )}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-xl leading-tight">
            <Link href={"/artwork/" + work.slug} className="hover:text-ochre-deep">{work.title}</Link>
          </h3>
          {work.artist && <p className="mt-1 text-sm text-foreground/80">{work.artist}</p>}
          {work.detail && <p className="mt-0.5 text-sm text-muted-foreground">{work.detail}</p>}
        </div>
        {work.price && <span className="shrink-0 pt-1 font-mono text-xs text-ochre-deep">{work.price}</span>}
      </div>
    </article>
  );
}
