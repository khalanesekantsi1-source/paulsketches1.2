import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Paulssketches — Basotho art, shared in a living gallery",
  description: "Discover Basotho visual artists and crafts in an interactive shared gallery.",
  metadataBase: new URL("https://paulsketches12.vercel.app"),
  openGraph: {
    title: "Paulssketches",
    description: "Basotho art, shared in a living gallery.",
    type: "website",
  },
};

function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="Paulssketches home">PAULS<span>SKETCHES</span></Link>
      <nav aria-label="Main navigation">
        <Link className="nav-gallery" href="/gallery">3D Gallery</Link>
        <Link href="/discover">Discover</Link>
        <Link href="/artists">Artists</Link>
      </nav>
      <Link className="header-cta" href="/studio">Artist studio <span>↗</span></Link>
    </header>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main>{children}</main>
        <footer className="site-footer">
          <Link className="footer-mark" href="/">PAULSSKETCHES</Link>
          <span>For Basotho visual artists and craftspeople.</span>
          <span>© {new Date().getFullYear()} Paulssketches</span>
        </footer>
      </body>
    </html>
  );
}
