import type { Upload } from "./storage";
import { createClient } from "./supabase/client";

/** Sends a picture to the address the server approved for it. */
export async function sendFile({ path, token }: Upload, file: File): Promise<boolean> {
  const { error } = (await createClient()?.storage.from("artworks").uploadToSignedUrl(path, token, file, { contentType: file.type })) ?? { error: true };
  return !error;
}
