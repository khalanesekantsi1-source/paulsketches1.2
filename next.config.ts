import type { NextConfig } from "next";

const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
