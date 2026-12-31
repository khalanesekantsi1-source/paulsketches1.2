"use server";

import { asViewer } from "@/lib/auth/as-viewer";
import * as posts from "@/lib/posts";

export const submitPost = async (input: { body: string; path: string | null }) => asViewer((viewer) => posts.submitPost(viewer, input));
