import { join } from "node:path";
import type { NextConfig } from "next";
import { assetVersion } from "./lib/gallery/asset-version";

/** Where this copy of the site lives. */
const SITE_URL = process.env.SITE_URL || "https://paulsketches.dartcloud.tech";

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
    STAGING: process.env.STAGING || "",
    GALLERY_VERSION: process.env.NODE_ENV === "production" ? assetVersion(join(process.cwd(), "public", "gallery")) : "",
  },
  // On staging a Cloudflare Worker passes requests on under another address, which Next would otherwise refuse as foreign.
  experimental: { serverActions: { allowedOrigins: [new URL(SITE_URL).host] } },
  headers: async () => [
    // Search engines should find the real site, not the copy it's tried out on.
    ...(process.env.STAGING ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : []),
    // Not a page to find through a search.
    { source: "/offline.html", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    {
      // Only addresses with a version, because those change when the files do.
      source: "/gallery/:file+",
      has: [{ type: "query", key: "v" }],
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
  redirects: async () => [
    // The site used to live on Vercel, which still answers at its old addresses.
    { source: "/:path*", has: [{ type: "host", value: "(?:.+\\.)?vercel\\.app" }], destination: SITE_URL + "/:path*", permanent: true },
    // Where the community page used to be.
    { source: "/community.html", destination: "/community", permanent: true },
    // Where links in emails from before the codes lead.
    { source: "/auth/callback", destination: "/sign-in", permanent: false },
    // The gallery before it was rebuilt.
    { source: "/gallery-experience.html", destination: "/gallery", permanent: true },
    // Behind the tunnel to our server, nothing else does this.
    ...(process.env.STANDALONE
      ? [{ source: "/:path*", has: [{ type: "header" as const, key: "x-forwarded-proto", value: "http" }], destination: SITE_URL + "/:path*", permanent: false }]
      : []),
  ],
  images: { loader: "custom", loaderFile: "./lib/photos.ts", imageSizes: [160, 320], deviceSizes: [640, 1080, 2048] },
};

export default nextConfig;
