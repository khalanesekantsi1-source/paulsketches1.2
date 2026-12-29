import { beforeEach, expect, test, vi } from "vitest";
import { artistData, artistSummary, artworkData, artworkSummary, galleryData, pageMetadata, shorten } from "./seo";

beforeEach(() => vi.stubEnv("SITE_URL", "https://gallery.example"));

const work = {
  title: "Milk n Honey", slug: "milk-n-honey", description: null as string | null, category: "Drawing", medium: "Charcoal and Graphite on Paper",
  status: "available", price_amount: 800 as number | null, currency: "LSL", width_cm: 29.7, height_cm: 42,
};
const artist = { name: "Sekantsi Khalane", bio: null as string | null, district: "Maseru" as string | null, forms: ["Pencil Drawings"] };

test("long text is cut between words", () => {
  expect(shorten("One two three four", 12)).toBe("One two…");
  expect(shorten("Short  and\nsweet", 40)).toBe("Short and sweet");
});

test("a page's address, title and words agree wherever they are given", () => {
  const page = pageMetadata({ title: "Artists", description: "Who they are.", path: "/artists" });
  expect(page).toMatchObject({
    title: "Artists",
    description: "Who they are.",
    alternates: { canonical: "/artists" },
    openGraph: { title: "Artists", description: "Who they are.", url: "/artists", siteName: "Paulssketches", images: [{ url: "/share.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: "Artists", description: "Who they are." },
  });
});

test("a piece is described by its artist's words, or else by its details", () => {
  expect(artworkSummary({ ...work, description: "Made in winter." }, "Sekantsi Khalane")).toBe("Made in winter.");
  expect(artworkSummary(work, "Sekantsi Khalane")).toBe(
    "Charcoal and Graphite on Paper by Sekantsi Khalane, 29.7 × 42 cm. Available for LSL 800. See it up close or on the wall of the 3D gallery.",
  );
  expect(artworkSummary({ ...work, status: "sold", medium: "", width_cm: null as never }, "Kevin")).toBe(
    "Drawing by Kevin. Sold. See it up close or on the wall of the 3D gallery.",
  );
});

test("an artist without a biography is described by what is known", () => {
  expect(artistSummary({ ...artist, bio: "Draws people." }, 3)).toBe("Draws people.");
  expect(artistSummary(artist, 3)).toBe("Sekantsi Khalane is a Basotho artist from Maseru, Lesotho, working in Pencil Drawings. See 3 pieces on Paulssketches.");
  expect(artistSummary({ ...artist, district: null, forms: [] }, 0)).toBe("Sekantsi Khalane is a Basotho artist on Paulssketches.");
});

test("search engines are told a price only when the piece can be bought at it", () => {
  const image = "https://photos.example/a.jpg", by = { name: "Sekantsi Khalane", id: "7" };
  expect(artworkData(work, by, image)).toMatchObject({
    "@type": "VisualArtwork",
    url: "https://gallery.example/artwork/milk-n-honey",
    creator: { "@type": "Person", name: "Sekantsi Khalane", url: "https://gallery.example/artists/7" },
    width: { "@type": "Distance", name: "29.7 cm" },
    offers: { "@type": "Offer", price: 800, priceCurrency: "LSL", availability: "https://schema.org/InStock" },
  });
  expect(artworkData({ ...work, status: "sold" }, by, image)).not.toHaveProperty("offers");
  expect(artworkData({ ...work, price_amount: null }, by, null)).not.toHaveProperty("offers");
  expect(artworkData(work, { name: "Martin", id: null }, null).creator).toEqual({ "@type": "Person", name: "Martin" });
});

test("an artist's own pages are named without the tracking in their links", () => {
  const data = artistData({ ...artist, id: "7", links: ["https://www.instagram.com/someone?utm_source=share&evlk=1", null, "not a link", "javascript:alert(1)"] });
  expect(data.mainEntity).toMatchObject({ name: "Sekantsi Khalane", sameAs: ["https://www.instagram.com/someone"] });
  expect(artistData({ ...artist, id: "7", links: [] }).mainEntity).not.toHaveProperty("sameAs");
});

test("the gallery is named once, with its address", () => {
  expect(galleryData()["@graph"].map((each) => each["@type"])).toEqual(["Organization", "WebSite"]);
  expect(JSON.stringify(galleryData())).toContain("https://gallery.example/");
});
