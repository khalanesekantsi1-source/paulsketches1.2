/** Lets each key through so many times in a stretch of time. It's kept in memory, so each copy of the site counts for itself. */
export function limiter(most: number, windowMs: number): (key: string) => boolean {
  const passed = new Map<string, number[]>();
  return (key) => {
    const since = Date.now() - windowMs;
    for (const [each, times] of passed) if (times.at(-1)! <= since) passed.delete(each);
    const recent = (passed.get(key) ?? []).filter((time) => time > since);
    if (recent.length >= most) return false;
    passed.set(key, [...recent, Date.now()]);
    return true;
  };
}

/** Who a request comes from, as Cloudflare says, or null without it. One home has many IPv6 addresses, which all start the same. */
export function visitorOf(headers: Headers): string | null {
  const address = headers.get("cf-connecting-ip");
  if (!address?.includes(":")) return address;
  return [...address.split("::")[0].split(":"), "0", "0", "0", "0"].slice(0, 4).join(":");
}
