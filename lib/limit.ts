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
