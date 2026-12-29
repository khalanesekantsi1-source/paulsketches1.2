import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type RankedRow = { key: string; label: string; detail?: string | null; href?: string; value: number; text?: string };
type RankedBarsProps = { title: string; description?: string; rows: RankedRow[]; empty: string; className?: string; children?: React.ReactNode };

/** A list from most to least, each with a bar and its number written out. */
export function RankedBars({ title, description, rows, empty, className, children }: RankedBarsProps) {
  const most = Math.max(...rows.map((row) => row.value), 1);
  return (
    <Card className={cn("min-w-0 [--card-spacing:--spacing(5)]", className)}>
      <CardHeader>
        <CardTitle className="text-xl font-normal"><h2>{title}</h2></CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {children}
        {rows.length ? (
          <ol className="space-y-4">
            {rows.map((row) => (
              <li key={row.key}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 truncate">
                    {row.href ? <Link href={row.href} className="font-medium underline-offset-4 hover:underline">{row.label}</Link> : <span className="font-medium">{row.label}</span>}
                    {row.detail && <span className="text-muted-foreground"> {row.detail}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{row.text ?? row.value.toLocaleString("en")}</span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-2">
                  <div className="h-full min-w-1 rounded-r-sm bg-chart-1" style={{ width: `${(row.value / most) * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}
