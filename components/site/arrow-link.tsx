import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type ArrowLinkProps = React.ComponentProps<typeof Link> & { external?: boolean };

/** Underlined text link with the diagonal arrow used across the site. */
export function ArrowLink({ className, children, external, ...props }: ArrowLinkProps) {
  return (
    <Link
      className={cn(
        "group/arrow inline-flex items-center gap-1 border-b border-ochre pb-0.5 text-sm font-medium text-foreground transition-colors hover:text-ochre-deep",
        className,
      )}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      {...props}
    >
      {children}
      <ArrowUpRight
        aria-hidden="true"
        className="size-3.5 text-ochre transition-transform group-hover/arrow:-translate-y-px group-hover/arrow:translate-x-px"
      />
    </Link>
  );
}
