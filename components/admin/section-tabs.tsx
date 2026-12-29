"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Section = { id: string; label: string; count: number; content: React.ReactNode };

/** Opens on the first section with something in it. */
export function SectionTabs({ sections }: { sections: Section[] }) {
  const [open, setOpen] = useState(() => (sections.find((section) => section.count > 0) ?? sections[0]).id);
  return (
    <Tabs value={open} onValueChange={(id) => setOpen(String(id))}>
      <TabsList variant="line" className="mb-5 h-11! w-full justify-start gap-5 overflow-x-auto overflow-y-hidden border-b">
        {sections.map((section) => (
          <TabsTrigger key={section.id} value={section.id} className="flex-none px-0.5">
            {section.label}
            <span className="ml-1 text-muted-foreground tabular-nums">{section.count}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map((section) => <TabsContent key={section.id} value={section.id}>{section.content}</TabsContent>)}
    </Tabs>
  );
}
