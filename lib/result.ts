/** What everything a person asks the server to do answers with. `error` is a sentence they can read. */
export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

export const done: Result = { ok: true, data: null };
export const refused = (error: string) => ({ ok: false as const, error });

/** Runs `work`, and turns anything unexpected into a sentence. What really happened goes in the server's log. */
export async function attempt<T>(work: () => Promise<Result<T>>, error = "Something went wrong. Please try again."): Promise<Result<T>> {
  try {
    return await work();
  } catch (reason) {
    console.error(reason);
    return refused(error);
  }
}
