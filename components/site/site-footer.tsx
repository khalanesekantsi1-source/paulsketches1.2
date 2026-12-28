import Link from "next/link";
import { ArrowUpRight, Mail, MessageCircle, Phone } from "lucide-react";
import ShareWebsiteButton from "@/app/share-website-button";
import { contact, mainNav } from "./nav";

const forArtists = [
  { href: "/sign-in", label: "Join as an artist" },
  { href: "/studio", label: "Artist studio" },
  { href: "/terms#submissions", label: "How submissions work" },
];

function FooterHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 font-sans text-sm font-semibold text-paper">{children}</h2>;
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-sm text-paper/70 transition-colors hover:text-ochre">
        {children}
      </Link>
    </li>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-earth text-paper">
      <div className="litema h-14 border-y border-ochre/30" aria-hidden="true" />
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="max-w-sm">
          <Link href="/" className="font-heading text-3xl tracking-tight">
            Pauls<span className="italic text-ochre">sketches</span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-paper/70">
            A shared gallery for Basotho visual artists and craftspeople. Walk the 3D gallery, find an artist, and ask
            about a piece directly.
          </p>
          <Link
            href="/gallery"
            className="mt-6 inline-flex items-center gap-1.5 border-b border-ochre pb-0.5 text-sm font-medium hover:text-ochre"
          >
            Enter the 3D gallery
            <ArrowUpRight className="size-3.5 text-ochre" aria-hidden="true" />
          </Link>
        </div>

        <div>
          <FooterHeading>Explore</FooterHeading>
          <ul className="space-y-3">
            {mainNav.map((item) => (
              <FooterLink key={item.href} href={item.href}>{item.label}</FooterLink>
            ))}
          </ul>
        </div>

        <div>
          <FooterHeading>For artists</FooterHeading>
          <ul className="space-y-3">
            {forArtists.map((item) => (
              <FooterLink key={item.href} href={item.href}>{item.label}</FooterLink>
            ))}
          </ul>
        </div>

        <div>
          <FooterHeading>Get in touch</FooterHeading>
          <ul className="space-y-3 text-sm text-paper/70">
            <li>
              <a href={"mailto:" + contact.email} className="inline-flex items-center gap-2.5 hover:text-ochre">
                <Mail className="size-4 text-ochre" aria-hidden="true" />
                {contact.email}
              </a>
            </li>
            <li>
              <a href={contact.phoneHref} className="inline-flex items-center gap-2.5 hover:text-ochre">
                <Phone className="size-4 text-ochre" aria-hidden="true" />
                {contact.phoneDisplay}
              </a>
            </li>
            <li>
              <a href={contact.whatsappHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 hover:text-ochre">
                <MessageCircle className="size-4 text-ochre" aria-hidden="true" />
                Message us on WhatsApp
              </a>
            </li>
          </ul>
          <p className="mt-5 text-sm text-paper/50">Based in Lesotho</p>
        </div>
      </div>

      <div className="border-t border-paper/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-sm text-paper/55 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>© {year} Paulssketches</span>
            <Link href="/terms" className="hover:text-ochre">Terms</Link>
            <Link href="/privacy" className="hover:text-ochre">Privacy</Link>
            <ShareWebsiteButton className="text-paper/55" />
          </div>
          <span>
            Created by <span className="text-paper">Sekantsi Khalane</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
