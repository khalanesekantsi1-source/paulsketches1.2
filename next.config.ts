import { join } from "node:path";
import type { NextConfig } from "next";
import { assetVersion } from "./lib/gallery/asset-version";

const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // For the Docker image: everything the server needs in one folder.
  output: process.env.STANDALONE ? "standalone" : undefined,
  env: {
    GALLERY_VERSION: process.env.NODE_ENV === "production" ? assetVersion(join(process.cwd(), "public", "gallery")) : "",
  },
  headers: async () => [
    // Search engines should find the real site, not the copy it's tried out on.
    ...(process.env.STAGING ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : []),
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
      ? [{ source: "/:path*", has: [{ type: "header" as const, key: "x-forwarded-proto", value: "http" }], destination: process.env.SITE_URL + "/:path*", permanent: false }]
      : []),
  ],
  // Artists upload full-size photos, which take longer than the default 7 seconds to fetch on a slow connection.
  experimental: { imgOptTimeoutInSeconds: 30 },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: storage ? [new URL("/storage/v1/object/public/artworks/**", storage)] : [],
  },
};

export default nextConfig;
