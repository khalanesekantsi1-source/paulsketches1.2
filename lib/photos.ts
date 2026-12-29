/** Any address on the domain works, even while the staging site there is down. */
const RESIZER = "https://paulssketches.dartcloud.tech/cdn-cgi/image";

/**
 * Artists upload full-size photos, so Cloudflare makes a smaller, compressed copy of each one and keeps it near visitors.
 * Every width of every photo counts towards 5,000 free copies a month, so pages share the few in next.config.ts.
 */
export default function photoUrl({ src, width }: { src: string; width: number }): string {
  return src.startsWith("https://") ? `${RESIZER}/width=${width},fit=scale-down,quality=75,format=auto/${src}` : src;
}
