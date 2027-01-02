import { join } from "node:path";
import type { NextConfig } from "next";
import { assetVersion } from "./lib/gallery/asset-version";

/** Where people find the site. */
const LIVE_URL = "https://paulsketches12.vercel.app";

/** Where this copy of the site lives. */
const SITE_URL = process.env.SITE_URL || LIVE_URL;

/** Where visits are counted for the admin dashboard. Staging shares the database, so it counts none. */
const COUNTED_HOSTS = process.env.STAGING ? "" : new URL(SITE_URL).hostname;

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
    // Every other address leads to the live site: dartcloud.tech, staging and Vercel's previews. Only a computer's own
    // addresses don't, for `pnpm dev` and for Docker's health check.
    {
      source: "/:path*",
      missing: [{ type: "host", value: "(?:paulsketches12\\.vercel\\.app|localhost|(?:\\d+\\.){3}\\d+)" }],
      destination: LIVE_URL + "/:path*",
      permanent: true,
    },
    // Where the community page used to be.
    { source: "/community.html", destination: "/community", permanent: true },
  ],
  images: { loader: "custom", loaderFile: "./lib/photos.ts", imageSizes: [160, 320], deviceSizes: [640, 1080, 2048] },
};

export default nextConfig;
