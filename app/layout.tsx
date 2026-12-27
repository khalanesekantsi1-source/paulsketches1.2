import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PwaRegister from "./pwa-register";
import PwaInstallButton from "./pwa-install-button";
import ShareWebsiteButton from "./share-website-button";
import "./globals.css";

export const metadata: Metadata = {
  title: "Paulssketches — Basotho art, shared in a living gallery",
  description: "Discover Basotho visual artists and crafts in an interactive shared gallery.",
  metadataBase: new URL("https://paulsketches12.vercel.app"),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    title: "Pauls Sketches",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "Paulssketches",
    description: "Basotho art, shared in a living gallery.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#191916",
  width: "device-width",
  initialScale: 1,
};

async function SiteHeader() {
  const db = await createClient();
  let isAdmin = false;
  if (db) {
    const { data: { user } } = await db.auth.getUser();
    if (user) {
      const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
      isAdmin = profile?.role === "admin";
    }
  }
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="Paulssketches home">PAULS<span>SKETCHES</span></Link>
      <nav aria-label="Main navigation">
        <Link className="nav-gallery" href="/gallery">3D Gallery</Link>
        <Link href="/community">Community</Link>
        <Link href="/discover">Discover</Link>
        <Link href="/artists">Artists</Link>
      </nav>
      <div className="header-actions">
        <PwaInstallButton />
        {isAdmin ? (
          <>
            <Link className="header-cta header-cta-secondary" href="/studio">Artist Studio <span>↗</span></Link>
            <Link className="header-cta" href="/admin">Admin Dashboard <span>↗</span></Link><Link className="header-cta header-cta-secondary" href="/admin/community">Community Review <span>↗</span></Link>
          </>
        ) : (
          <Link className="header-cta" href="/studio">Artist Studio <span>↗</span></Link>
        )}
      </div>
    </header>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdnjs.cloudflare.com" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap" />
      </head>
      <body>
        <PwaRegister />
        <SiteHeader />
        <main>{children}</main>
        <footer className="site-footer">
          <Link className="footer-mark" href="/">PAULSSKETCHES</Link>
          <span>For Basotho visual artists and craftspeople.</span>
          <span>© {new Date().getFullYear()} Paulssketches</span>
          <ShareWebsiteButton />
          <span className="footer-credit">Created by <strong>Sekantsi Khalane</strong></span>
        </footer>
      </body>
    </html>
  );
}
