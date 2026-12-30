"use server";

import { asViewer } from "@/lib/auth/as-viewer";
import * as storage from "@/lib/storage";
import * as studio from "@/lib/studio";

// Anyone can call these with anything, so the functions they lead to check who is asking and what was sent.

export const approveUpload = async (file: { type: string; size: number }, folder: storage.Folder = "") => asViewer((viewer) => storage.approveUpload(viewer, file, folder));
export const saveProfile = async (input: studio.ProfileInput) => asViewer((viewer) => studio.saveProfile(viewer, input));
export const submitArtwork = async (input: studio.ArtworkInput) => asViewer((viewer) => studio.submitArtwork(viewer, input));
export const setArtworkStatus = async (id: string, status: string) => asViewer((viewer) => studio.setArtworkStatus(viewer, id, status));
export const deleteArtwork = async (id: string) => asViewer((viewer) => studio.deleteArtwork(viewer, id));
export const hideArtwork = async (id: string) => asViewer((viewer) => studio.hideArtwork(viewer, id));
