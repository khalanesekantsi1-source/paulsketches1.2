"use client";

import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { CountDay, VisitDay } from "@/lib/admin/analytics";
import { longDate, shortDate } from "@/lib/dates";
import { ChartCard } from "./chart-card";

const FEW_DAYS = 14;
const shown = (value: number | null) => value?.toLocaleString("en") ?? "Not counted yet";
const height = "aspect-auto h-64 w-full";

const axes = (
  <>
    <CartesianGrid vertical={false} stroke="var(--border)" />
    <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10} minTickGap={28} tickFormatter={shortDate} />
    <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} tickFormatter={(value: number) => value.toLocaleString("en")} />
  </>
);
const tooltip = (cursor: object) => (
  <ChartTooltip
    cursor={cursor}
    content={<ChartTooltipContent indicator="line" className="min-w-44 bg-popover" labelFormatter={(_, payload) => longDate(payload[0].payload.day)} />}
  />
);

const visitLook = {
  visits: { label: "Visits", color: "var(--chart-1)" },
  visitors: { label: "Unique visitors", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function VisitsChart({ days, startedOn, className }: { days: VisitDay[]; startedOn: string | null; className?: string }) {
  // With only a few days a line has too little to show without its points.
  const dots = days.filter((day) => day.visits !== null).length <= FEW_DAYS;
  const dot = (color: string) => (dots ? { r: 4, fill: color, stroke: "var(--card)", strokeWidth: 2, fillOpacity: 1 } : false);
  return (
    <ChartCard
      className={className}
      title="Visits"
      description={"Each day in Lesotho. Today is still being counted." + (startedOn ? ` Counting began on ${longDate(startedOn)}.` : "")}
      columns={["Day", "Visits", "Unique visitors"]}
      rows={days.toReversed().map((day) => [longDate(day.day), shown(day.visits), shown(day.visitors)])}
    >
      <ChartContainer config={visitLook} className={height} aria-label="Visits and unique visitors each day">
        <ComposedChart data={days} margin={{ top: 8, right: 12, left: -8 }} accessibilityLayer>
          {axes}
          {tooltip({ stroke: "var(--input)" })}
          <Area dataKey="visits" type="linear" stroke="var(--color-visits)" strokeWidth={2} fill="var(--color-visits)" fillOpacity={0.1} dot={dot("var(--color-visits)")} isAnimationActive={false} />
          <Line dataKey="visitors" type="linear" stroke="var(--color-visitors)" strokeWidth={2} dot={dot("var(--color-visitors)")} isAnimationActive={false} />
          <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
        </ComposedChart>
      </ChartContainer>
    </ChartCard>
  );
}

const viewLook = { count: { label: "Artwork views", color: "var(--chart-1)" } } satisfies ChartConfig;

export function ViewsChart({ days, className }: { days: CountDay[]; className?: string }) {
  return (
    <ChartCard
      className={className}
      title="Artwork views"
      description="Pieces opened in the 3D gallery each day. Today is still being counted."
      columns={["Day", "Artwork views"]}
      rows={days.toReversed().map((day) => [longDate(day.day), shown(day.count)])}
    >
      <ChartContainer config={viewLook} className={height} aria-label="Artwork views each day">
        <BarChart data={days} margin={{ top: 8, right: 12, left: -8 }} accessibilityLayer>
          {axes}
          {tooltip({ fill: "var(--muted)" })}
          <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
