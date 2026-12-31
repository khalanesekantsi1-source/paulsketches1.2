import { attempt, refused, type Result } from "@/lib/result";
import { getViewer, type Viewer } from "./viewer";

/** Runs something for the person who is signed in. Every server action that isn't for visitors goes through here. */
export const asViewer = <T>(work: (viewer: Viewer) => Promise<Result<T>>): Promise<Result<T>> =>
  attempt(async () => {
    const viewer = await getViewer();
    return viewer ? work(viewer) : refused("Please sign in again.");
  });
