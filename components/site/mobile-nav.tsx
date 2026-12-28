"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { mainNav } from "./nav";
import { isActive } from "./nav-links";

export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />}>
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="right" className="w-[85vw] max-w-sm bg-paper p-0">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="font-heading text-xl">Paulssketches</SheetTitle>
        </SheetHeader>
        <nav aria-label="Main" className="flex flex-col px-3 py-2">
          {mainNav.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "border-b border-border/70 px-3 py-4 font-heading text-2xl text-muted-foreground last:border-b-0",
                  active && "text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t px-6 py-6">
          <Link href="/studio" onClick={() => setOpen(false)} className={buttonVariants({ size: "lg" })}>
            Artist studio
          </Link>
          {isAdmin && (
            <Link href="/admin" onClick={() => setOpen(false)} className={buttonVariants({ variant: "outline", size: "lg" })}>
              Admin dashboard
            </Link>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
