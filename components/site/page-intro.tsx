import { cn } from "@/lib/utils";

type PageIntroProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
};

/** Consistent page opening: serif title, a short plain-language description, optional actions. */
export function PageIntro({ title, description, actions, className }: PageIntroProps) {
  return (
    <div className={cn("flex flex-col gap-6 pb-10 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">{title}</h1>
        {description && <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function PageShell({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 md:py-16", className)} {...props} />;
}
