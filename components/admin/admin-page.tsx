import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type AdminPageProps = { title: string; description?: string; actions?: React.ReactNode; children: React.ReactNode };

/** The bar with the menu button and the page's name, and the page beneath it. */
export function AdminPage({ title, description, actions, children }: AdminPageProps) {
  return (
    <>
      <header className="peer sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-paper/95 px-4 py-2 backdrop-blur-md sm:px-6">
        <SidebarTrigger className="-ml-2 size-10 md:size-8" />
        <h1 className="mr-auto text-2xl tracking-tight">{title}</h1>
        {actions}
      </header>
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 transition-opacity sm:px-6 md:py-8 peer-has-data-pending:opacity-50">
        {description && <p className="mb-6 max-w-2xl text-muted-foreground">{description}</p>}
        {children}
      </div>
    </>
  );
}

export function LoadProblem({ errors }: { errors: string[] }) {
  if (!errors.length) return null;
  return (
    <p role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
      Some of this didn’t load, so numbers and lists may be incomplete. Refresh the page to try again. ({errors.join("; ")})
    </p>
  );
}

export function Empty({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-dashed border-input px-6 py-12 text-center", className)}>
      <p className="font-heading text-xl">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
