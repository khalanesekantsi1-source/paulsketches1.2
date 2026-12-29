"use client";

import { useState } from "react";
import { ChartColumn, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

type ChartCardProps = {
  title: string;
  description?: string;
  /** The same numbers as the chart, for reading exactly or with a screen reader. */
  columns: string[];
  rows: (string | number)[][];
  className?: string;
  children: React.ReactNode;
};

export function ChartCard({ title, description, columns, rows, className, children }: ChartCardProps) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className={cn("min-w-0 [--card-spacing:--spacing(5)]", className)}>
      <CardHeader>
        <CardTitle className="text-xl font-normal"><h2>{title}</h2></CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        <CardAction>
          <Button variant="ghost" size="sm" className="h-10 md:h-7" onClick={() => setAsTable(!asTable)}>
            {asTable ? <ChartColumn data-icon="inline-start" /> : <Table2 data-icon="inline-start" />}
            {asTable ? "Show chart" : "Show table"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {asTable ? (
          <div className="max-h-72 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>{columns.map((name, i) => <TableHead key={name} className={cn(i > 0 && "text-right")}>{name}</TableHead>)}</TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, i) => (
                  <TableRow key={i}>
                    {row.map((cell, j) => <TableCell key={j} className={cn(j > 0 && "text-right tabular-nums")}>{cell}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : children}
      </CardContent>
    </Card>
  );
}
