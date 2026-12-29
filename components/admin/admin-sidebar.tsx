"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, ChartColumn, ChevronsUpDown, Frame, Globe, LayoutDashboard, LogOut, Mail, MessagesSquare, Palette, UserCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from "@/components/ui/sidebar";
import type { Queue } from "@/lib/admin/session";
import { createClient } from "@/lib/supabase/client";

const watch = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/analytics", label: "Analytics", icon: ChartColumn },
];
const manage = [
  { href: "/admin/artworks", label: "Artworks", icon: Frame, waiting: "artworks" },
  { href: "/admin/artists", label: "Artists", icon: UserCheck, waiting: "artists" },
  { href: "/admin/community", label: "Community", icon: MessagesSquare, waiting: "posts" },
  { href: "/admin/enquiries", label: "Enquiries", icon: Mail, waiting: "enquiries" },
] as const;

type Item = { href: string; label: string; icon: React.ComponentType; waiting?: keyof Queue };

function Items({ items, queue }: { items: readonly Item[]; queue: Queue }) {
  const path = usePathname();
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu className="gap-0.5">
      {items.map(({ href, label, icon: Icon, waiting }) => {
        const count = waiting ? queue[waiting] : 0;
        const isActive = path === href;
        return (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              isActive={isActive}
              tooltip={count ? `${label}, ${count} waiting` : label}
              className="h-10 md:h-9"
              render={<Link href={href} aria-current={isActive ? "page" : undefined} onClick={() => setOpenMobile(false)} />}
            >
              <Icon />
              <span>{label}</span>
            </SidebarMenuButton>
            {count > 0 && (
              <SidebarMenuBadge className="top-2.5! right-2 bg-ochre/20 text-ink md:top-2!">
                {count}
                <span className="sr-only"> waiting</span>
              </SidebarMenuBadge>
            )}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function AdminSidebar({ user, queue }: { user: { name: string; email: string }; queue: Queue }) {
  const { isMobile } = useSidebar();

  async function signOut() {
    await createClient()?.auth.signOut();
    window.location.href = "/";
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center px-4 group-data-[collapsible=icon]:px-2">
        <Link href="/" aria-label="Paulssketches home" className="font-heading text-xl tracking-tight text-ink group-data-[collapsible=icon]:text-center">
          <span className="group-data-[collapsible=icon]:hidden">Pauls<span className="text-ochre italic">sketches</span></span>
          <span aria-hidden="true" className="hidden group-data-[collapsible=icon]:inline">P<span className="text-ochre italic">s</span></span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent><Items items={watch} queue={queue} /></SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Manage</SidebarGroupLabel>
          <SidebarGroupContent><Items items={manage} queue={queue} /></SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label={`Account, ${user.name}`} />}>
                <Avatar><AvatarFallback className="bg-ink text-paper">{user.name[0].toUpperCase()}</AvatarFallback></Avatar>
                <span className="grid min-w-0 flex-1 text-left leading-tight">
                  <span className="truncate font-medium text-ink">{user.name}</span>
                  <span className="truncate text-xs">{user.email}</span>
                </span>
                <ChevronsUpDown className="ml-auto" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? "top" : "right"} align="end" sideOffset={8} className="w-52 *:min-h-10 md:*:min-h-8 *:data-[slot=dropdown-menu-separator]:min-h-px">
                <DropdownMenuItem render={<Link href="/" />}><Globe />View the site</DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/gallery" />}><Box />Open the 3D gallery</DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/studio" />}><Palette />Your studio</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}><LogOut />Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
