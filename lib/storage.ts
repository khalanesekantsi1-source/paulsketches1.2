import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { canSubmit, type Viewer } from "./auth/viewer";
import { pictureProblem } from "./pictures";
import { refused, type Result } from "./result";

const OPEN_FOR_SECONDS = 300;

/** The stored files, for the server only: the secret key passes every rule, so check who is asking first. */
function files() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_SECRET_KEY isn’t set, so pictures can’t be uploaded or removed.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage;
}

const isClean = (path: string) => !path.split("/").some((part) => part === "" || part === "." || part === "..");

/** Whether a picture is in this person's own folder. */
export const ownsPath = ({ id }: { id: string }, path: string): boolean => typeof path === "string" && path.startsWith(id + "/") && isClean(path);

/** Where one picture may be sent, and the pass for it. */
export type Upload = { path: string; token: string };
export type Folder = "" | "community/";

/** Lets someone put one picture in their own folder. The file itself goes straight to the storage. */
export async function approveUpload(viewer: Viewer, file: { type: string; size: number }, folder: Folder): Promise<Result<Upload>> {
  if (!canSubmit(viewer)) return refused("Uploads open once the gallery approves you.");
  const problem = pictureProblem(file);
  if (problem) return refused(problem);
  if (folder !== "" && folder !== "community/") return refused("That picture can’t go there.");
  const path = `${viewer.id}/${folder}${randomUUID()}.${file.type.split("/")[1]}`;
  const { data, error } = await files().from("artworks").createSignedUploadUrl(path);
  if (error) throw error;
  return { ok: true, data: { path, token: data.token } };
}

/** Says whether it worked. A picture that stays behind shouldn't undo what was done with the rest. */
export async function removePictures(paths: string[]): Promise<boolean> {
  if (!paths.length) return true;
  try {
    const { error } = await files().from("artworks").remove(paths);
    if (error) throw error;
    return true;
  } catch (error) {
    console.error("Pictures couldn’t be removed:", paths, error);
    return false;
  }
}

/** Whether a path is where visitors put the pictures for a commission request. */
export const isReference = (path: unknown): path is string => typeof path === "string" && path.startsWith("incoming/") && path.length <= 200 && isClean(path);

/** A short-lived address for a picture that came with a commission request. */
export async function openReference(path: string): Promise<string | null> {
  if (!isReference(path)) return null;
  const { data } = await files().from("references").createSignedUrl(path, OPEN_FOR_SECONDS);
  return data?.signedUrl ?? null;
}
