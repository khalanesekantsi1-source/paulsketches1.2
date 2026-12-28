import type { NextConfig } from "next";

const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: storage ? [new URL("/storage/v1/object/public/artworks/**", storage)] : [],
  },
};

export default nextConfig;
