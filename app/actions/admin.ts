"use server";

import { asViewer } from "@/lib/auth/as-viewer";
import * as moderation from "@/lib/moderation";

export const approveArtist = async (id: string, approved: boolean, wasTurnedDown: boolean) =>
  asViewer((viewer) => moderation.approveArtist(viewer, id, approved, wasTurnedDown));
export const turnDownArtist = async (id: string, note: string) => asViewer((viewer) => moderation.turnDownArtist(viewer, id, note));
export const turnDownArtwork = async (id: string, note: string) => asViewer((viewer) => moderation.turnDownArtwork(viewer, id, note));
export const publishArtwork = async (placing: moderation.Placing) => asViewer((viewer) => moderation.publishArtwork(viewer, placing));
export const editArtwork = async (edit: moderation.ArtworkEdit) => asViewer((viewer) => moderation.editArtwork(viewer, edit));
export const takeDownArtwork = async (id: string) => asViewer((viewer) => moderation.takeDownArtwork(viewer, id));
export const moveEnquiry = async (id: string, state: string) => asViewer((viewer) => moderation.moveEnquiry(viewer, id, state));
export const reviewPost = async (review: moderation.Review) => asViewer((viewer) => moderation.reviewPost(viewer, review));
export const openPicture = async (path: string) => asViewer((viewer) => moderation.openPicture(viewer, path));
