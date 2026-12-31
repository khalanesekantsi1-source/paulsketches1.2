import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Viewer } from "./auth/viewer";
import { db } from "./db";
import { loadPosts, submitPost } from "./posts";
import * as storage from "./storage";
import { emptyDatabase, makePerson } from "./testing/database";

let artist: Viewer, other: Viewer, admin: Viewer, waiting: Viewer;
beforeEach(async () => {
  await emptyDatabase();
  artist = await makePerson({ name: "Lerato" });
  other = await makePerson({ name: "Thabo" });
  admin = await makePerson({ name: "Paul", role: "admin", approved: false });
  waiting = await makePerson({ name: "New", approved: false });
});
afterEach(() => vi.restoreAllMocks());

let minute = 0;
const post = (author: Viewer, body: string, status = "approved") =>
  db().community_posts.create({ data: { author_id: author.id, body, status, created_at: new Date(Date.UTC(2026, 0, 1, 0, minute++)) }, select: { id: true } });
const bodies = async (viewer: Viewer | null) => (await loadPosts(viewer)).map((each) => each.body);

test("visitors see approved posts by approved artists and by the gallery, newest first", async () => {
  await post(artist, "first");
  await post(admin, "from the gallery");
  await post(waiting, "no longer approved");
  await post(artist, "waiting", "pending");
  await post(artist, "refused", "rejected");
  expect(await bodies(null)).toEqual(["from the gallery", "first"]);
  expect((await loadPosts(null))[1]).toMatchObject({ author_id: artist.id, author: { display_name: "Lerato" }, status: "approved", created_at: expect.stringMatching(/^2026-01-01T/) });
});

test("authors also see their own waiting and refused posts, and nobody else's", async () => {
  await post(artist, "mine, waiting", "pending");
  await post(artist, "mine, refused", "rejected");
  await post(other, "theirs", "pending");
  expect(await bodies(artist)).toEqual(["mine, refused", "mine, waiting"]);
  expect(await bodies(admin)).toEqual([]);
});

test("at most 30 posts", async () => {
  for (let i = 0; i < 31; i++) await post(artist, `post ${i}`);
  const shown = await bodies(null);
  expect(shown).toHaveLength(30);
  expect(shown[0]).toBe("post 30");
});

test("a new post always waits to be read", async () => {
  const path = `${artist.id}/community/${randomUUID()}.jpeg`;
  expect(await submitPost(artist, { body: "  Hello \n", path, status: "approved", author_id: other.id } as never)).toEqual({ ok: true, data: null });
  expect((await submitPost(admin, { body: "Gallery news", path: null })).ok).toBe(true);
  const saved = await db().community_posts.findMany({ select: { author_id: true, body: true, image_path: true, status: true }, orderBy: { created_at: "asc" } });
  expect(saved).toEqual([
    { author_id: artist.id, body: "Hello", image_path: path, status: "pending" },
    { author_id: admin.id, body: "Gallery news", image_path: null, status: "pending" },
  ]);
});

test("a post that isn't allowed isn't saved, and nobody's picture is removed", async () => {
  const remove = vi.spyOn(storage, "removePictures");
  expect((await submitPost(artist, { body: " ", path: null })).ok).toBe(false);
  expect((await submitPost(artist, { body: "x".repeat(3001), path: null })).ok).toBe(false);
  expect((await submitPost(artist, { body: { contains: "" } as never, path: null })).ok).toBe(false);
  expect((await submitPost(waiting, { body: "Hello", path: null })).ok).toBe(false);
  expect((await submitPost(artist, { body: "Hello", path: `${other.id}/community/a.jpeg` })).ok).toBe(false);
  expect((await submitPost(artist, { body: "Hello", path: `${artist.id}/../${other.id}/a.jpeg` })).ok).toBe(false);
  expect(await db().community_posts.count()).toBe(0);
  expect(remove).not.toHaveBeenCalled();
});
