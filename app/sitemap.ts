import type { MetadataRoute } from "next";
import photoUrl from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

const PAGES = ["/", "/gallery", "/discover", "/artists", "/community", "/privacy", "/terms"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const address = (path: string) => new URL(path, process.env.SITE_URL).href;
  const pages = PAGES.map((path) => ({ url: address(path) }));
  const db = await createClient();
  if (!db) return pages;
  const [works, artists] = await Promise.all([
    db.from("artworks").select("slug,image_path,created_at").eq("published", true).order("created_at", { ascending: false }),
    db.from("profiles").select("id").eq("approved", true).in("role", ["artist", "admin"]).order("display_name"),
  ]);
  // A short list would tell search engines that the rest is gone. An error makes them try again.
  const error = works.error ?? artists.error;
  if (error) throw error;
  return [
    ...pages,
    ...works.data!.map(({ slug, image_path, created_at }) => ({
      url: address("/artwork/" + slug),
      lastModified: created_at,
      // Next puts these into the file as they are.
      images: image_path
        ? [photoUrl({ src: db.storage.from("artworks").getPublicUrl(image_path).data.publicUrl, width: 1080 }).replaceAll("&", "&amp;")]
        : undefined,
    })),
    ...artists.data!.map(({ id }) => ({ url: address("/artists/" + id) })),
  ];
}
