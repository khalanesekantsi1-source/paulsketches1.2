import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "3D gallery",
  description: "Walk around a gallery of Basotho art in your browser. Stop at any piece to see it up close and read who made it.",
  path: "/gallery",
});

export default function GalleryPage() {
  return <h1 className="sr-only">3D gallery</h1>;
}
