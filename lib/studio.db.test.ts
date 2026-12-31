import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Viewer } from "./auth/viewer";
import { db } from "./db";
import { approveUpload, openReference, ownsPath, removePictures } from "./storage";
import { askAgain, deleteArtwork, loadStudio, saveProfile, setArtworkStatus, submitArtwork, type ArtworkInput, type ProfileInput } from "./studio";
import { anon, emptyDatabase, makePerson } from "./testing/database";
import { sendFile } from "./upload";

const picture = () => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "hills.jpg", { type: "image/jpeg" });
const isThere = async (path: string) => (await fetch(anon().storage.from("artworks").getPublicUrl(path).data.publicUrl)).ok;

/** Uploads a picture the way the studio does. */
async function upload(viewer: Viewer, folder: "" | "community/" = "") {
  const answer = await approveUpload(viewer, picture(), folder);
  if (!answer.ok) throw new Error(answer.error);
  expect(await sendFile(answer.data, picture())).toBe(true);
  return answer.data.path;
}

const work = (path: string, more: object = {}): ArtworkInput => ({
  title: " Blue hills ", artist_credit: "Lerato", category: "Painting", medium: "", description: "", width_cm: 40.5, height_cm: null, price_amount: 0, path, ...more,
});
const profile: ProfileInput = { display_name: "Lerato M.", bio: "Hello", district: "Leribe", mediums: ["wool"], art_forms: ["Painting"], website: "https://example.com", instagram: "" };

let artist: Viewer, other: Viewer, admin: Viewer, waiting: Viewer;
beforeEach(async () => {
  await emptyDatabase();
  artist = await makePerson();
  other = await makePerson({ name: "Thabo" });
  admin = await makePerson({ name: "Paul", role: "admin", approved: false });
  waiting = await makePerson({ name: "New", approved: false });
});
afterEach(() => vi.restoreAllMocks());

let slot = 0;
/** A piece as it is after the gallery put it up. */
async function published(owner = artist, path = `${owner.id}/${randomUUID()}.jpeg`) {
  return db().artworks.create({ data: { artist_id: owner.id, title: "Hills", slug: randomUUID(), image_path: path, thumb_path: path, published: true, room: 1, slot: slot++ }, select: { id: true } });
}
const stored = (id: string) => db().artworks.findUnique({ where: { id }, select: { published: true, status: true, room: true, slot: true } });

test("saving a profile changes only what the form asks for", async () => {
  expect(await saveProfile(waiting, { ...profile, id: other.id, role: "admin", approved: true } as ProfileInput)).toEqual({ ok: true, data: null });
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ display_name: "Lerato M.", district: "Leribe", mediums: ["wool"], instagram: null, role: "artist", approved: false });
  expect(await db().profiles.findUnique({ where: { id: other.id } })).toMatchObject({ display_name: "Thabo" });
});

test("a missing profile is made, waiting for approval", async () => {
  await db().profiles.delete({ where: { id: artist.id } });
  expect((await saveProfile(artist, profile)).ok).toBe(true);
  expect(await db().profiles.findUnique({ where: { id: artist.id } })).toMatchObject({ role: "artist", approved: false });
});

test("a profile with something wrong in it isn't saved", async () => {
  for (const wrong of [{ display_name: " " }, { display_name: "x".repeat(81) }, { bio: "x".repeat(1201) }, { website: "javascript:alert(1)" }, { instagram: "nonsense" }, { district: "Paris" }]) {
    expect((await saveProfile(artist, { ...profile, ...wrong })).ok, JSON.stringify(wrong).slice(0, 40)).toBe(false);
  }
  expect((await db().profiles.findUniqueOrThrow({ where: { id: artist.id } })).display_name).toBe("Lerato");
});

test("only approved artists and administrators can upload", async () => {
  expect((await approveUpload(waiting, picture(), "")).ok).toBe(false);
  for (const viewer of [artist, admin]) {
    const path = await upload(viewer);
    expect(ownsPath(viewer, path)).toBe(true);
    expect(await isThere(path)).toBe(true);
  }
  expect(await upload(artist, "community/")).toMatch(new RegExp(`^${artist.id}/community/[\\w-]+\\.jpeg$`));
});

test("only pictures the site can show, and not too large ones", async () => {
  expect((await approveUpload(artist, { type: "image/svg+xml", size: 10 }, "")).ok).toBe(false);
  expect((await approveUpload(artist, { type: "image/png", size: 12 * 1024 * 1024 }, "")).ok).toBe(true);
  expect((await approveUpload(artist, { type: "image/png", size: 12 * 1024 * 1024 + 1 }, "")).ok).toBe(false);
  expect((await approveUpload(artist, { type: "image/png", size: 10 }, "../" as "")).ok).toBe(false);
});

test("an approved address takes one file, and only there", async () => {
  const answer = await approveUpload(artist, picture(), "");
  if (!answer.ok) throw new Error(answer.error);
  expect(await sendFile({ ...answer.data, path: `${other.id}/a.jpeg` }, picture())).toBe(false);
  expect(await sendFile(answer.data, picture())).toBe(true);
  expect(await sendFile(answer.data, picture())).toBe(false);
  expect((await anon().storage.from("artworks").upload(`${artist.id}/b.jpeg`, picture())).error).not.toBeNull();
});

test("a path belongs to the person whose folder it's in", () => {
  expect(ownsPath(artist, `${artist.id}/a.jpeg`)).toBe(true);
  for (const path of [`${other.id}/a.jpeg`, `${artist.id}/../${other.id}/a.jpeg`, `${artist.id}`, `${artist.id}x/a.jpeg`, "", null, { startsWith: "" }]) {
    expect(ownsPath(artist, path as string), String(path)).toBe(false);
  }
});

test("a submitted piece waits for the gallery, whatever was sent along", async () => {
  const path = await upload(artist);
  const answer = await submitArtwork(artist, work(path, { published: true, room: 2, slot: 5, status: "sold", artist_id: other.id, credited_profile_id: other.id }));
  if (!answer.ok) throw new Error(answer.error);
  expect(answer.data).toMatchObject({ title: "Blue hills", medium: "Painting", published: false, room: 0, slot: null, status: "available", image_path: path });
  expect(answer.data.slug).toMatch(/^blue-hills-[a-z0-9]+$/);
  expect(typeof answer.data.created_at).toBe("string");
  const row = await db().artworks.findUniqueOrThrow({ where: { id: answer.data.id }, select: { artist_id: true, credited_profile_id: true, width_cm: true, price_amount: true } });
  expect([row.artist_id, row.credited_profile_id, Number(row.width_cm), Number(row.price_amount)]).toEqual([artist.id, artist.id, 40.5, 0]);
});

test("a piece the gallery itself sends in is credited to nobody's profile", async () => {
  const answer = await submitArtwork(admin, work(await upload(admin)));
  if (!answer.ok) throw new Error(answer.error);
  expect((await db().artworks.findUniqueOrThrow({ where: { id: answer.data.id }, select: { credited_profile_id: true } })).credited_profile_id).toBeNull();
});

test("nobody submits before approval, or with something wrong", async () => {
  expect((await submitArtwork(waiting, work(`${waiting.id}/a.jpeg`))).ok).toBe(false);
  for (const wrong of [{ title: " " }, { title: "x".repeat(121) }, { artist_credit: "" }, { category: "Nonsense" }, { width_cm: 0 }, { height_cm: 1001 }, { price_amount: -1 }]) {
    expect((await submitArtwork(artist, work(`${artist.id}/a.jpeg`, wrong))).ok, JSON.stringify(wrong).slice(0, 40)).toBe(false);
  }
  expect(await db().artworks.count()).toBe(0);
});

test("a picture from someone else's folder is refused, and stays where it is", async () => {
  const path = await upload(other);
  expect((await submitArtwork(artist, work(path))).ok).toBe(false);
  expect(await db().artworks.count()).toBe(0);
  expect(await isThere(path)).toBe(true);
});

test("a picture whose piece couldn't be saved is removed", async () => {
  const path = await upload(artist);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(db().artworks, "create").mockRejectedValue(new Error("offline"));
  const answer = await submitArtwork(artist, work(path));
  expect(answer).toEqual({ ok: false, error: expect.not.stringContaining("offline") });
  expect(await isThere(path)).toBe(false);
});

test("a status is one of the four, and set by the artist or an administrator", async () => {
  const { id } = await published();
  expect((await setArtworkStatus(other, id, "sold")).ok).toBe(false);
  expect((await setArtworkStatus(artist, id, "stolen")).ok).toBe(false);
  expect((await setArtworkStatus(artist, { not: "" } as unknown as string, "sold")).ok).toBe(false);
  expect((await stored(id))?.status).toBe("available");
  expect((await setArtworkStatus(artist, id, "sold")).ok).toBe(true);
  expect((await stored(id))?.status).toBe("sold");
  expect((await setArtworkStatus(admin, id, "reserved")).ok).toBe(true);
  expect((await stored(id))?.status).toBe("reserved");
});

test("a piece is deleted with its picture, by the artist or an administrator", async () => {
  for (const viewer of [artist, admin]) {
    const path = await upload(artist);
    const { id } = await published(artist, path);
    expect((await deleteArtwork(other, id)).ok).toBe(false);
    expect(await stored(id)).not.toBeNull();
    expect(await deleteArtwork(viewer, id)).toEqual({ ok: true, data: { picturesRemoved: true } });
    expect(await stored(id)).toBeNull();
    expect(await isThere(path)).toBe(false);
  }
});

test("deleting a piece never removes a picture from another artist's folder", async () => {
  const path = await upload(other);
  const { id } = await published(artist, path);
  expect(await deleteArtwork(artist, id)).toEqual({ ok: true, data: { picturesRemoved: false } });
  expect(await isThere(path)).toBe(true);
});

test("a visitor's reference picture opens only from its own folder", async () => {
  const path = `incoming/${randomUUID()}.png`;
  await anon().storage.from("references").upload(path, new File(["x"], "x.png", { type: "image/png" }));
  const address = await openReference(path);
  expect((await fetch(address!)).ok).toBe(true);
  for (const wrong of ["other/a.png", "incoming/../a.png", "incoming/missing.png", { a: 1 }]) expect(await openReference(wrong as string)).toBeNull();
});

test("removing nothing, or something already gone, is fine", async () => {
  expect(await removePictures([])).toBe(true);
  expect(await removePictures([`${artist.id}/gone.jpeg`])).toBe(true);
});

test("the studio shows someone's own work, enquiries and views", async () => {
  const { id } = await published();
  await published(other);
  await db().inquiries.createMany({ data: [{ artist_id: artist.id, artwork_id: id, name: "Ana", email: "a@example.com", details: { wants_to_buy: "yes" } }, { artist_id: other.id, name: "Ben", email: "b@example.com" }] });
  await db().art_views.createMany({ data: [{ artwork_id: id, viewer_key: "one1" }, { artwork_id: id, viewer_key: "two2" }, { artwork_id: id, viewer_key: "old1", created_at: new Date(Date.now() - 31 * 86_400_000) }] });
  await db().art_searches.create({ data: { query: "wool" } });

  const studio = await loadStudio(artist);
  expect(studio.profile).toMatchObject({ id: artist.id, display_name: "Lerato" });
  expect(studio.artworks.map((each) => each.id)).toEqual([id]);
  expect(studio.inquiries.map((each) => [each.name, each.details])).toEqual([["Ana", { wants_to_buy: "yes" }]]);
  expect(studio.viewCounts).toEqual({ [id]: 2 });
  expect(studio.recentSearches).toEqual([]);
  expect((await loadStudio(admin)).recentSearches).toEqual(["wool"]);
});

test("someone turned down sees why, and can ask again", async () => {
  expect((await askAgain(waiting)).ok).toBe(false);
  await db().profiles.update({ where: { id: waiting.id }, data: { rejected_at: new Date(), rejection_reason: "Tell us more." } });
  expect((await loadStudio(waiting)).turnedDown).toBe("Tell us more.");
  expect((await askAgain(waiting)).ok).toBe(true);
  expect((await loadStudio(waiting)).turnedDown).toBeNull();
  // The gallery still sees what it said the last time.
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: false, rejected_at: null, rejection_reason: "Tell us more." });
});

test("an artist sees why a piece was turned down", async () => {
  await db().artworks.create({ data: { artist_id: artist.id, title: "Hills", slug: "hills", image_path: "a.jpeg", moderation_status: "rejected", review_note: "Too dark" }, select: { id: true } });
  expect((await loadStudio(artist)).artworks).toMatchObject([{ published: false, moderation_status: "rejected", review_note: "Too dark" }]);
});
