"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { mainNav } from "./nav";

export function isActive(pathname: string, href: string) {
  return href === "/gallery" ? pathname === "/gallery" || pathname === "/" : pathname.startsWith(href);
}

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {mainNav.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
              active && "text-foreground underline decoration-ochre decoration-2 underline-offset-[10px]",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
