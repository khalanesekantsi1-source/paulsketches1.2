import type { Metadata } from "next";
import { contact } from "@/components/site/nav";
import { priceLabel, sizeLabel, statusLabel } from "./artwork";

export const SITE_NAME = "Paulssketches";
const SHARE_PICTURE = { url: "/share.jpg", width: 1200, height: 630, alt: "The entrance to the Paulssketches 3D gallery, with its doors open" };
/** About as much as search results show. */
const LONGEST = 160;

const address = (path: string) => new URL(path, process.env.SITE_URL).href;

/** On one line, and cut between words if it has to be. */
export function shorten(text: string, longest = LONGEST): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= longest) return line;
  const cut = line.slice(0, longest);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)).replace(/[\s,.;:]+$/, "") + "…";
}

type Page = { title: string; description: string; path: string; picture?: { url: string; alt: string }; type?: "website" | "article" | "profile" };

/** What search engines and shared links say about a page. The layout adds the site's name to the title. */
export function pageMetadata({ title, description, path, picture, type = "website" }: Page): Metadata {
  const images = [picture ?? SHARE_PICTURE];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, type, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** For pages that are nobody's search result. */
export const privatePage = (title: string): Metadata => ({ title, robots: { index: false } });

type Work = {
  title: string;
  slug: string;
  description: string | null;
  category: string | null;
  medium: string | null;
  status: string;
  price_amount: number | string | null;
  currency: string | null;
  width_cm: number | string | null;
  height_cm: number | string | null;
};

const isForSale = (work: Work) => work.status === "available" && work.price_amount !== null;

export function artworkSummary(work: Work, artist: string): string {
  if (work.description?.trim()) return shorten(work.description);
  const size = sizeLabel(work.width_cm, work.height_cm);
  const what = `${work.medium || work.category || "Artwork"} by ${artist}${size ? `, ${size}` : ""}.`;
  const status = isForSale(work) ? `Available for ${priceLabel(work.price_amount, work.currency)}` : statusLabel(work.status);
  return shorten(`${what} ${status}. See it up close or on the wall of the 3D gallery.`);
}

type Artist = { name: string; bio: string | null; district: string | null; forms: string[] };

export function artistSummary({ name, bio, district, forms }: Artist, pieces: number): string {
  if (bio?.trim()) return shorten(bio);
  const from = district ? ` from ${district}, Lesotho,` : "";
  const works = forms.length ? ` working in ${forms.join(", ")}` : "";
  const who = `${name} is a Basotho artist${from}${works}`.replace(/,$/, "");
  return shorten(pieces ? `${who}. See ${pieces} ${pieces === 1 ? "piece" : "pieces"} on ${SITE_NAME}.` : `${who} on ${SITE_NAME}.`);
}

const distance = (cm: number | string | null) => (Number(cm) > 0 ? { "@type": "Distance", name: `${Number(cm)} cm` } : undefined);

/** Drops what isn't known, so nothing is claimed about it. */
const known = <T extends object>(data: T) => Object.fromEntries(Object.entries(data).filter(([, value]) => value)) as Partial<T>;

/** A piece, as schema.org describes one. */
export function artworkData(work: Work, artist: { name: string; id: string | null }, image: string | null) {
  const url = address("/artwork/" + work.slug);
  return known({
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: work.title,
    url,
    image,
    description: work.description?.trim(),
    artform: work.category,
    artMedium: work.medium,
    width: distance(work.width_cm),
    height: distance(work.height_cm),
    creator: known({ "@type": "Person", name: artist.name, url: artist.id && address("/artists/" + artist.id) }),
    offers: isForSale(work) && {
      "@type": "Offer",
      url,
      price: Number(work.price_amount),
      priceCurrency: work.currency || "LSL",
      availability: "https://schema.org/InStock",
    },
  });
}

/** A web address without what was added to follow the people who share it. */
function plainLink(link: string | null): string[] {
  if (!link || !/^https?:\/\//i.test(link) || !URL.canParse(link)) return [];
  const url = new URL(link);
  for (const key of [...url.searchParams.keys()]) if (/^utm_|^(evlk|igsh|igshid|fbclid|gclid)$/.test(key)) url.searchParams.delete(key);
  return [url.href];
}

export function artistData({ id, name, bio, district, links }: Omit<Artist, "forms"> & { id: string; links: (string | null)[] }) {
  const sameAs = links.flatMap(plainLink);
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: known({
      "@type": "Person",
      name,
      url: address("/artists/" + id),
      description: bio?.trim(),
      homeLocation: district && { "@type": "Place", name: district + ", Lesotho" },
      sameAs: sameAs.length > 0 && sameAs,
    }),
  };
}

export function galleryData() {
  const url = address("/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": url + "#gallery", name: SITE_NAME, url, logo: address("/icon-512.png"), telephone: contact.phoneHref.replace("tel:", "") },
      { "@type": "WebSite", name: SITE_NAME, url, publisher: { "@id": url + "#gallery" } },
    ],
  };
}
