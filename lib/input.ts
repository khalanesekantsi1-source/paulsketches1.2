// What a browser sends to a server action can be anything, whatever the types say. These read one value each.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Also keeps objects out of queries, where Prisma would read them as conditions. */
export const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

/** The number, null when there is none, or undefined when it's not allowed. */
export function number(value: unknown, least: number, most: number): number | null | undefined {
  if (value === null || value === undefined) return null;
  return typeof value === "number" && value >= least && value <= most ? value : undefined;
}

/** A web address, null when there is none, or undefined when it's something else, such as a script. */
export function link(value: unknown): string | null | undefined {
  const address = text(value);
  if (!address) return null;
  return URL.canParse(address) && ["http:", "https:"].includes(new URL(address).protocol) ? address : undefined;
}
