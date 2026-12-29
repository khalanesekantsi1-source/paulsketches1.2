/** The Supabase channel that says who is on the site right now. */
export const LIVE_CHANNEL = "ps-live-visitors";

const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Maseru", year: "numeric", month: "2-digit", day: "2-digit" });

/** The date in Lesotho, as 2026-12-29. */
export const lesothoDay = (at: string | Date) => day.format(new Date(at));

/** Staging, previews and development share the real site's database, so only its own addresses may add to the numbers. */
export const isCounted = (host: string | null, counted = process.env.COUNTED_HOSTS ?? "") =>
  Boolean(host) && counted.split(",").includes(host!.split(":")[0]);

/** Pictures of links and search engines open pages too. */
export const isBot = (agent: string) => /bot|crawl|spider|slurp|preview|lighthouse|headless/i.test(agent);

const SECTIONS: [start: string, name: string][] = [
  ["/gallery", "3D gallery"],
  ["/discover", "Discover"],
  ["/artwork", "Artworks"],
  ["/artists", "Artists"],
  ["/community", "Community"],
  ["/studio", "Artist studio"],
];
const isUnder = (path: string, start: string) => path === start || path.startsWith(start + "/");

/** The part of the site an address belongs to, or null where nobody counts as a visitor. */
export function sectionOf(path: string): string | null {
  if (path === "/") return "Home";
  if (isUnder(path, "/admin") || isUnder(path, "/auth")) return null;
  return SECTIONS.find(([start]) => isUnder(path, start))?.[1] ?? "Other pages";
}
