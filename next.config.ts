import { join } from "node:path";
import type { NextConfig } from "next";
import { assetVersion } from "./lib/gallery/asset-version";

/** Where this copy of the site lives. On Vercel that is its main address, so a domain added there is picked up by itself. */
const SITE_URL =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "https://paulsketches12.vercel.app");

/** Where visits are counted for the admin dashboard. Staging shares the database, so it counts none. */
const COUNTED_HOSTS = process.env.STAGING
  ? ""
  : [new URL(SITE_URL).hostname, "paulsketches12.vercel.app", "paulsketches12-pauls-sketches.vercel.app"].join(",");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // For the Docker image: everything the server needs in one folder.
  output: process.env.STANDALONE ? "standalone" : undefined,
  // Written into the build, so they are the same when it runs.
  env: {
    SITE_URL,
    COUNTED_HOSTS,
    GALLERY_VERSION: process.env.NODE_ENV === "production" ? assetVersion(join(process.cwd(), "public", "gallery")) : "",
  },
  headers: async () => [
    // Search engines should find the real site, not the copy it's tried out on.
    ...(process.env.STAGING ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : []),
    // Leftovers that would compete with the real pages.
    { source: "/:file(gallery-experience.html|offline.html)", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    {
      // Only addresses with a version, because those change when the files do.
      source: "/gallery/:file+",
      has: [{ type: "query", key: "v" }],
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
  redirects: async () => [
    // Where the community page used to be.
    { source: "/community.html", destination: "/community", permanent: true },
    // Vercel does this by itself. Behind the staging tunnel, nothing else does.
    ...(process.env.STAGING
      ? [{ source: "/:path*", has: [{ type: "header" as const, key: "x-forwarded-proto", value: "http" }], destination: SITE_URL + "/:path*", permanent: false }]
      : []),
  ],
  images: { loader: "custom", loaderFile: "./lib/photos.ts", imageSizes: [160, 320], deviceSizes: [640, 1080, 2048] },
};

export default nextConfig;
