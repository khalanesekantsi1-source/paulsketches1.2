"use client";

import { Button } from "@/components/ui/button";

/** Takes the place of a page that couldn't be made. What went wrong is in the server's log. */
export function WentWrong({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="mx-auto w-full max-w-xl flex-1 px-5 py-20 text-center">
      <h1 className="text-3xl tracking-tight">This page didn’t load</h1>
      <p className="mt-3 text-muted-foreground">Something went wrong on our side. Try again in a moment.</p>
      <Button size="lg" onClick={retry} className="mt-6">Try again</Button>
    </div>
  );
}
