import type { Metadata, Viewport } from "next";
import { DM_Mono, DM_Sans, Playfair_Display } from "next/font/google";
import { Audience } from "@/components/site/audience";
import { Toaster } from "@/components/ui/sonner";
import { SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";
import PwaRegister from "./pwa-register";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-playfair" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono" });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "A shared gallery for Basotho visual artists and craftspeople.",
  applicationName: SITE_NAME,
  metadataBase: new URL(process.env.SITE_URL!),
  // Lets search results show the art large.
  robots: { "max-image-preview": "large" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/apple-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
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
        <Audience />
        {children}
        <Toaster theme="light" position="bottom-center" />
      </body>
    </html>
  );
}
