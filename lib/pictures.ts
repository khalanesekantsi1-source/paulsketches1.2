/** What the site can show, and what the storage accepts. */
export const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const MOST_PICTURE_BYTES = 12 * 1024 * 1024;

/** What's wrong with a picture someone chose, if anything. */
export function pictureProblem({ type, size }: { type: string; size: number }): string | null {
  if (!PICTURE_TYPES.includes(type)) return "Use a JPG, PNG, WebP or AVIF image.";
  if (!(size > 0 && size <= MOST_PICTURE_BYTES)) return "Use an image smaller than 12 MB.";
  return null;
}
