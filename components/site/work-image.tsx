import { ViewTransition } from "react";

/** The same piece on two pages: its picture moves from one to the other rather than being swapped. */
export function WorkImage({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={"work-" + slug} share="work" default="none">
      {children}
    </ViewTransition>
  );
}
