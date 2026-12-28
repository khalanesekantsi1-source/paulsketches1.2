import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLink } from "@/components/site/arrow-link";
import GalleryFrame from "./gallery-frame";

export default async function GalleryPage() {
  return (
    <section className="mx-auto w-full max-w-[1680px] px-3 py-6 sm:px-6 md:py-10">
      <div className="mb-6 flex flex-col gap-6 px-2 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-5xl">Walk into the work</h1>
          <p className="mt-3 text-muted-foreground sm:text-lg">
            Original work by Basotho artists across many forms, materials and traditions.
          </p>
        </div>
        <form action="/discover" role="search" className="flex w-full gap-2 md:max-w-md">
          <label className="sr-only" htmlFor="gallery-search">Search the collection</label>
          <Input
            id="gallery-search"
            type="search"
            name="q"
            placeholder="Search art, artists or materials"
            className="h-11 bg-card"
          />
          <Button type="submit" size="lg">
            <Search data-icon="inline-start" />
            Search
          </Button>
        </form>
      </div>

      <div className="relative h-[74dvh] min-h-[460px] overflow-hidden rounded-2xl border border-[#c9c0b1] bg-[#211f1a] shadow-[0_28px_70px_#312b211c] md:h-[min(80vh,940px)] md:min-h-[540px] md:rounded-3xl">
        <GalleryFrame
          supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
          publishableKey={process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ""}
        />
      </div>

      <div className="flex flex-col gap-3 px-2 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Painting, drawing, sculpture, textiles, photography, craft and digital work.
        </p>
        <ArrowLink href="/artists">Meet the artists</ArrowLink>
      </div>
    </section>
  );
}
