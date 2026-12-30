import { refused, type Result } from "./result";

/** What a server action answers, or a sentence for when no answer came back. For the browser. */
export const ask = <T>(action: Promise<Result<T>>): Promise<Result<T>> =>
  action.catch(() => refused("Check your connection, refresh the page and try again."));
