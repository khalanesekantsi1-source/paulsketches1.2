import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { isAdminLooking } from "@/lib/auth/viewer";
import { buttonVariants } from "@/components/ui/button";
import PwaInstallButton from "@/app/pwa-install-button";
import { cn } from "@/lib/utils";
import { HeaderSurface } from "./header-surface";
import { NavLinks } from "./nav-links";
import { MobileNav } from "./mobile-nav";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Paulssketches home" className={"font-heading text-xl tracking-tight " + className}>
      Pauls<span className="italic text-ochre">sketches</span>
    </Link>
  );
}

/** `overEntrance` is for the landing page, where the header sits on the 3D view. */
export async function SiteHeader({ overEntrance = false }: { overEntrance?: boolean }) {
  const isAdmin = await isAdminLooking();

  return (
    <header className="sticky top-0 isolate z-40" data-site-header>
      <HeaderSurface overEntrance={overEntrance} />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Wordmark />
        <NavLinks />
        <div className="flex items-center gap-2">
          <PwaInstallButton />
          {isAdmin && (
            <Link href="/admin" className={cn(buttonVariants({ variant: "ghost" }), "hidden md:inline-flex")}>
              Admin
            </Link>
          )}
          <Link href="/studio" className={cn(buttonVariants({ variant: "outline" }), "hidden md:inline-flex")}>
            Artist studio
            <ArrowUpRight data-icon="inline-end" className="text-ochre" />
          </Link>
          <MobileNav isAdmin={isAdmin} />
        </div>
      </div>
    </header>
  );
}
