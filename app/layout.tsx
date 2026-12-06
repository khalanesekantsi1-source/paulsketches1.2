import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Paulssketches — Art with a story",
  description: "A contemporary art gallery and home for original charcoal, graphite and mixed-media work.",
  metadataBase: new URL("https://paulsketches12.vercel.app"),
  openGraph: {
    title: "Paulssketches",
    description: "Original art. Personal stories. A gallery without borders.",
    type: "website",
  },
};

function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="Paulssketches home">PAULS<span>SKETCHES</span></Link>
      <nav aria-label="Main navigation">
        <Link href="/discover">Discover</Link>
        <Link href="/artists">Artists</Link>
        <Link href="/gallery">3D Gallery</Link>
      </nav>
      <Link className="header-cta" href="/sign-in">Artist studio <span>↗</span></Link>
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
          <span>Made for art, made in Lesotho.</span>
          <span>© {new Date().getFullYear()} Paulssketches</span>
        </footer>
      </body>
    </html>
  );
}
