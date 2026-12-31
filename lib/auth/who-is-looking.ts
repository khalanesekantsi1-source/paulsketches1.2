export type Looking = { id: string | null; isAdmin: boolean };

let answer: Promise<Looking> | undefined;

/** Who has this page open, asked once. Fails when it can't be told, and then nothing should be counted. */
export function whoIsLooking(): Promise<Looking> {
  return (answer ??= fetch("/api/viewer").then((response) => {
    if (!response.ok) throw new Error("Couldn’t tell who is looking");
    return response.json();
  }));
}
