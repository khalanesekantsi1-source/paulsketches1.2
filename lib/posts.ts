import { canSubmit, type Viewer } from "./auth/viewer";
import { LONGEST_POST, POST, type Post } from "./community";
import { db } from "./db";
import { text } from "./input";
import { done, refused, type Result } from "./result";
import { ownsPath, removePictures } from "./storage";

const MOST_POSTS = 30;

/** Posts everyone can read, and the viewer's own while they wait or after they were turned down. */
export async function loadPosts(viewer: Viewer | null): Promise<Post[]> {
  const open = { status: "approved", author: { OR: [{ approved: true }, { role: "admin" }] } };
  const posts = await db().community_posts.findMany({
    where: viewer ? { OR: [open, { author_id: viewer.id }] } : open,
    select: POST,
    orderBy: { created_at: "desc" },
    take: MOST_POSTS,
  });
  return posts.map((post) => ({ ...post, created_at: post.created_at.toISOString() }));
}

/** Hands a post to the gallery, which reads it before anyone else can. */
export async function submitPost(viewer: Viewer, input: { body: string; path: string | null }): Promise<Result> {
  if (!canSubmit(viewer)) return refused("You can post once the gallery approves you.");
  const body = text(input.body);
  const { path } = input;
  if (!body) return refused("Write something first.");
  if (body.length > LONGEST_POST) return refused("Keep your post under 3,000 characters.");
  if (path !== null && !ownsPath(viewer, path)) return refused("Choose the picture again.");
  try {
    await db().community_posts.create({ data: { author_id: viewer.id, body, image_path: path, status: "pending" }, select: { id: true } });
    return done;
  } catch (error) {
    console.error("A post couldn’t be saved:", error);
    if (path) await removePictures([path]);
    return refused("It wasn’t saved. Please try again.");
  }
}
