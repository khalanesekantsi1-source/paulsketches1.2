import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

type StatTileProps = { label: string; value: React.ReactNode; detail?: React.ReactNode; change?: number | null; days?: number };

export function StatTile({ label, value, detail, change = null, days }: StatTileProps) {
  const Arrow = change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <Card className="min-w-0">
      <CardContent>
        <p className="text-muted-foreground">{label}</p>
        <p className="mt-1.5 text-3xl font-semibold tracking-tight">{value}</p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {change !== null ? (
            <>
              <span className="font-medium text-foreground">
                {change !== 0 && <Arrow aria-hidden="true" className="mr-0.5 inline size-3.5" />}
                {change > 0 ? "Up " : change < 0 ? "Down " : "No change"}
                {change !== 0 && `${Math.abs(change)}%`}
              </span>{" "}
              on the {days} days before
            </>
          ) : detail}
        </p>
      </CardContent>
    </Card>
  );
}
