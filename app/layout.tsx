import type { Metadata, Viewport } from "next";
import { DM_Mono, DM_Sans, Playfair_Display } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import PwaRegister from "./pwa-register";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-playfair" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono" });

export const metadata: Metadata = {
  title: "Paulssketches — Basotho art, shared in a living gallery",
  description: "Discover Basotho visual artists and crafts in an interactive shared gallery.",
  metadataBase: new URL(process.env.SITE_URL || "https://paulsketches12.vercel.app"),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    title: "Paulssketches",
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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={cn(dmSans.variable, playfair.variable, dmMono.variable)}>
      <body className="flex min-h-dvh flex-col">
        <PwaRegister />
        {children}
        <Toaster theme="light" position="bottom-center" />
      </body>
    </html>
  );
}
