"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export function RangePicker({ days, ranges }: { days: number; ranges: readonly number[] }) {
  const router = useRouter();
  const path = usePathname();
  const [isPending, start] = useTransition();
  return (
    <ToggleGroup
      aria-label="Period"
      variant="outline"
      spacing={0}
      value={[String(days)]}
      data-pending={isPending || undefined}
      onValueChange={([chosen]) => {
        if (chosen) start(() => router.replace(`${path}?days=${chosen}`, { scroll: false }));
      }}
    >
      {ranges.map((range) => (
        <ToggleGroupItem key={range} value={String(range)} className="h-10 px-3! md:h-8">
          {range} days
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
