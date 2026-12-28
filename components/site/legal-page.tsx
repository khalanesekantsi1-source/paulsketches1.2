import { PageShell } from "@/components/site/page-intro";

export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro: string; children: React.ReactNode }) {
  return (
    <PageShell className="max-w-3xl">
      <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated {updated}</p>
      <p className="mt-8 text-lg leading-relaxed">{intro}</p>
      <div className="mt-10 space-y-10 [&_h2]:mb-3 [&_h2]:text-2xl [&_li]:mt-2 [&_p]:leading-relaxed [&_p]:text-muted-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:text-muted-foreground">
        {children}
      </div>
    </PageShell>
  );
}
