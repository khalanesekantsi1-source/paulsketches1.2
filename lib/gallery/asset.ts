/**
 * Where a file in `public/gallery` is. Browsers keep these for a year, so the address carries a version that changes with
 * the files. `next.config.ts` works it out.
 */
export function asset(file: string): string {
  const version = process.env.GALLERY_VERSION;
  return `/gallery/${file}${version ? `?v=${version}` : ""}`;
}
