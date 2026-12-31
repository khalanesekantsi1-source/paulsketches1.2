const at = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Maseru", ...options });
const long = at({ day: "numeric", month: "long", year: "numeric" });
const short = at({ day: "numeric", month: "short" });

/** Dates in Lesotho, the same wherever they are written out. */
export const longDate = (when: string) => long.format(new Date(when));
export const shortDate = (when: string) => short.format(new Date(when));

/** Dates travel to the browser as text. */
export const dated = <Row extends { created_at: Date }>(row: Row) => ({ ...row, created_at: row.created_at.toISOString() });
