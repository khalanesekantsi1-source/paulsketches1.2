import { cookies } from "next/headers";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { loadQueue, requireAdmin } from "@/lib/admin/session";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Admin");

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [viewer, queue, jar] = await Promise.all([requireAdmin(), loadQueue(), cookies()]);
  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={jar.get("sidebar_state")?.value !== "false"}>
        <AdminSidebar user={viewer} queue={queue} />
        <SidebarInset className="min-w-0">{children}</SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
