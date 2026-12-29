import { join } from "node:path";
import type { NextConfig } from "next";
import { assetVersion } from "./lib/gallery/asset-version";

const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    GALLERY_VERSION: process.env.NODE_ENV === "production" ? assetVersion(join(process.cwd(), "public", "gallery")) : "",
  },
  // Only addresses with a version, because those change when the files do.
  headers: async () => [
    {
      source: "/gallery/:file+",
      has: [{ type: "query", key: "v" }],
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
  // Where the community page used to be.
  redirects: async () => [{ source: "/community.html", destination: "/community", permanent: true }],
  // Artists upload full-size photos, which take longer than the default 7 seconds to fetch on a slow connection.
  experimental: { imgOptTimeoutInSeconds: 30 },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: storage ? [new URL("/storage/v1/object/public/artworks/**", storage)] : [],
  },
};

export default nextConfig;
