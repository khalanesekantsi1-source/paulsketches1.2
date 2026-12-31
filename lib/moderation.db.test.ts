import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import type { Viewer } from "./auth/viewer";
import { db } from "./db";
import { anon, emptyDatabase, makePerson, sql } from "./testing/database";

const sendEmail = vi.hoisted(() => vi.fn());
vi.mock("./email/send", () => ({ sendEmail }));
const { approveArtist, editArtwork, moveEnquiry, openPicture, publishArtwork, reviewPost, takeDownArtwork, turnDownArtist, turnDownArtwork } = await import("./moderation");

let artist: Viewer, admin: Viewer, waiting: Viewer;
beforeEach(async () => {
  sendEmail.mockReset().mockResolvedValue(true);
  await emptyDatabase();
  artist = await makePerson({ name: "Lerato" });
  // The database only shows work by approved people, so the gallery's own account needs approving too.
  admin = await makePerson({ name: "Paul", role: "admin" });
  waiting = await makePerson({ name: "New", approved: false });
});

const piece = (more: object = {}) =>
  db().artworks.create({ data: { artist_id: artist.id, title: "Hills", slug: randomUUID(), image_path: "a.jpeg", ...more }, select: { id: true } });
const stored = (id: string) => db().artworks.findUnique({ where: { id }, select: { published: true, room: true, slot: true, artist_credit: true, credited_profile_id: true } });
const post = (more: object = {}) => db().community_posts.create({ data: { author_id: artist.id, body: "Hello", ...more }, select: { id: true } });
const enquiry = () => db().inquiries.create({ data: { name: "Neo", email: "neo@example.com" }, select: { id: true } });
const edit = (id: string, more: object = {}) => ({
  id, title: " Charcoal hills ", artist_credit: "Lerato M.", category: "Drawing", medium: "", description: "Dawn.", width_cm: 40.5, height_cm: null, price_amount: 900,
  profileId: null, status: null, ...more,
});
const placing = (id: string, more: object = {}) => ({ id, room: 0, credit: " Lerato ", profileId: null, ...more });

test("an approved artist can do none of it", async () => {
  const [work, shown, { id: postId }, { id: enquiryId }] = [await piece(), await piece({ published: true, slot: 0 }), await post(), await enquiry()];
  const answers = await Promise.all([
    approveArtist(artist, waiting.id, true),
    publishArtwork(artist, placing(work.id)),
    takeDownArtwork(artist, shown.id),
    moveEnquiry(artist, enquiryId, "closed"),
    reviewPost(artist, { id: postId, from: "pending", status: "approved", note: null }),
    openPicture(artist, "incoming/a.png"),
    turnDownArtist(artist, waiting.id, "No"),
    turnDownArtwork(artist, work.id, "No"),
    editArtwork(artist, edit(shown.id)),
  ]);
  for (const answer of answers) expect(answer).toEqual({ ok: false, error: "Only a gallery administrator can do this." });
  expect((await db().profiles.findUniqueOrThrow({ where: { id: waiting.id } })).approved).toBe(false);
  expect((await stored(work.id))?.published).toBe(false);
  expect((await stored(shown.id))?.published).toBe(true);
  expect((await db().inquiries.findUniqueOrThrow({ where: { id: enquiryId } })).state).toBe("new");
  expect((await db().community_posts.findUniqueOrThrow({ where: { id: postId } })).status).toBe("pending");
});

test("an id that isn't one changes nothing", async () => {
  await enquiry();
  for (const id of ["", "nonsense", { not: "" } as never, randomUUID()]) {
    const answers = [
      await approveArtist(admin, id, false),
      await publishArtwork(admin, placing(id)),
      await takeDownArtwork(admin, id),
      await moveEnquiry(admin, id, "closed"),
      await reviewPost(admin, { id, from: "pending", status: "approved", note: null }),
      await turnDownArtist(admin, id, "No"),
      await turnDownArtwork(admin, id, "No"),
      await editArtwork(admin, edit(id)),
    ];
    for (const answer of answers) expect(answer.ok).toBe(false);
  }
  expect(await db().profiles.count({ where: { approved: true } })).toBe(2);
  expect(await db().inquiries.count({ where: { state: "new" } })).toBe(1);
  expect(await db().profiles.count({ where: { rejected_at: { not: null } } })).toBe(0);
});

test("approving an artist, and taking it back", async () => {
  expect((await approveArtist(admin, waiting.id, true)).ok).toBe(true);
  expect((await db().profiles.findUniqueOrThrow({ where: { id: waiting.id } })).approved).toBe(true);
  expect((await approveArtist(admin, waiting.id, false)).ok).toBe(true);
  expect((await db().profiles.findUniqueOrThrow({ where: { id: waiting.id } })).approved).toBe(false);
  expect((await approveArtist(admin, waiting.id, "yes" as never)).ok).toBe(false);
  expect((await approveArtist(admin, admin.id, false)).ok).toBe(false);
});

test("a piece gets the first free frame, its credit and its artist's profile", async () => {
  await piece({ published: true, room: 0, slot: 0 });
  await piece({ published: true, room: 0, slot: 2 });
  const { id } = await piece();
  expect(await publishArtwork(admin, placing(id, { profileId: artist.id }))).toEqual({ ok: true, data: null });
  expect(await stored(id)).toEqual({ published: true, room: 0, slot: 1, artist_credit: "Lerato", credited_profile_id: artist.id });
});

test("two pieces placed at once get different frames", async () => {
  const [one, two] = [await piece(), await piece()];
  const answers = await Promise.all([publishArtwork(admin, placing(one.id)), publishArtwork(admin, placing(two.id))]);
  expect(answers.map((answer) => answer.ok)).toEqual([true, true]);
  expect([(await stored(one.id))?.slot, (await stored(two.id))?.slot].sort()).toEqual([0, 1]);
});

test("a full corridor says so", async () => {
  for (let slot = 0; slot < 13; slot++) await piece({ published: true, room: 0, slot });
  const { id } = await piece();
  expect(await publishArtwork(admin, placing(id))).toEqual({ ok: false, error: "That destination has no free frames. Choose another room or the corridor." });
  expect((await stored(id))?.published).toBe(false);
});

test("what the database won't publish comes back as a sentence, and other trouble doesn't", async () => {
  const { id } = await piece();
  expect(await publishArtwork(admin, placing(id, { room: 7 }))).toMatchObject({ ok: false, error: expect.stringMatching(/three rooms/) });
  expect(await publishArtwork(admin, placing(id, { credit: " " }))).toMatchObject({ ok: false });
  expect(await publishArtwork(admin, placing(id, { profileId: waiting.id }))).toMatchObject({ ok: false, error: expect.stringMatching(/approved artist profile/) });
  expect(await publishArtwork(admin, placing(id, { profileId: "nonsense" }))).toMatchObject({ ok: false });
  await expect(publishArtwork(admin, placing(id, { room: 1.5 }))).resolves.toMatchObject({ ok: false });
  await sql("alter function public.admin_publish_artwork(uuid, integer, text, uuid) rename to away");
  try {
    await expect(publishArtwork(admin, placing(id))).rejects.toThrow();
  } finally {
    await sql("alter function public.away(uuid, integer, text, uuid) rename to admin_publish_artwork");
  }
});

test("telling the database who is asking doesn't outlast the change", async () => {
  await publishArtwork(admin, placing((await piece()).id));
  for (let i = 0; i < 6; i++) {
    const [{ who }] = await db().$queryRaw<{ who: string | null }[]>`select nullif(current_setting('request.jwt.claims', true), '') as who`;
    expect(who).toBeNull();
  }
});

test("taking a piece down keeps it, waiting to be placed", async () => {
  const { id } = await piece({ published: true, slot: 0 });
  expect((await takeDownArtwork(admin, id)).ok).toBe(true);
  expect((await stored(id))?.published).toBe(false);
});

test("an enquiry moves between the three lists only", async () => {
  const { id } = await enquiry();
  expect((await moveEnquiry(admin, id, "replied")).ok).toBe(true);
  expect((await moveEnquiry(admin, id, "gone")).ok).toBe(false);
  expect((await db().inquiries.findUniqueOrThrow({ where: { id } })).state).toBe("replied");
});

test("a review is kept with who made it", async () => {
  const { id } = await post();
  expect((await reviewPost(admin, { id, from: "pending", status: "rejected", note: " Too blurry ", reviewed_by: artist.id } as never)).ok).toBe(true);
  expect(await db().community_posts.findUnique({ where: { id } })).toMatchObject({ status: "rejected", review_note: "Too blurry", reviewed_by: admin.id, reviewed_at: expect.any(Date) });
  expect((await reviewPost(admin, { id, from: "rejected", status: "approved", note: "ignored" })).ok).toBe(true);
  expect(await db().community_posts.findUnique({ where: { id } })).toMatchObject({ status: "approved", review_note: null });
});

test("a post someone else already dealt with, or a refusal without a reason, isn't changed", async () => {
  const { id } = await post({ status: "approved" });
  expect(await reviewPost(admin, { id, from: "pending", status: "rejected", note: "No" })).toMatchObject({ ok: false, error: expect.stringMatching(/Refresh/) });
  expect((await reviewPost(admin, { id, from: "approved", status: "rejected", note: " " })).ok).toBe(false);
  expect((await reviewPost(admin, { id, from: "approved", status: "rejected", note: "x".repeat(501) })).ok).toBe(false);
  expect((await reviewPost(admin, { id, from: "approved", status: "pending", note: null })).ok).toBe(false);
  expect((await reviewPost(admin, { id, from: { not: "" } as never, status: "rejected", note: "No" })).ok).toBe(false);
  expect((await db().community_posts.findUniqueOrThrow({ where: { id } })).status).toBe("approved");
});

test("only pictures people sent with a request open", async () => {
  const path = `incoming/${randomUUID()}.png`;
  await anon().storage.from("references").upload(path, new File(["x"], "x.png", { type: "image/png" }));
  const answer = await openPicture(admin, path);
  expect(answer.ok && (await fetch(answer.data)).ok).toBe(true);
  for (const wrong of ["other/a.png", "incoming/../a.png", "incoming/missing.png"]) expect((await openPicture(admin, wrong)).ok).toBe(false);
});

test("a note is gone as soon as its artist or piece is public", async () => {
  await db().profiles.update({ where: { id: waiting.id }, data: { rejected_at: new Date(), rejection_reason: "Too short" } });
  // The way a version of the site that knows nothing of notes does it.
  await sql("update public.profiles set approved = true where id = $1", [waiting.id]);
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: true, rejected_at: null, rejection_reason: null });
  const { id } = await piece({ moderation_status: "rejected", review_note: "Too dark", reviewed_by: admin.id, reviewed_at: new Date() });
  await publishArtwork(admin, placing(id, { wasTurnedDown: true }));
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: true, moderation_status: "approved", review_note: null, reviewed_by: null, reviewed_at: null });
  await takeDownArtwork(admin, id);
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: false, moderation_status: "approved" });
});

test("turning a person down keeps the reason and emails them once", async () => {
  const answers = await Promise.all([turnDownArtist(admin, waiting.id, " Tell us more. "), turnDownArtist(admin, waiting.id, " Tell us more. ")]);
  expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: false, rejected_at: expect.any(Date), rejection_reason: "Tell us more." });
  await vi.waitFor(() => expect(sendEmail).toHaveBeenCalled());
  expect(sendEmail).toHaveBeenCalledTimes(1);
  expect(sendEmail.mock.calls[0][0]).toEqual([waiting.email]);
  expect(sendEmail.mock.calls[0][1].text).toContain("Tell us more.");
});

test("turning a piece down keeps the reason, who decided, and emails its artist", async () => {
  const { id } = await piece();
  expect((await turnDownArtwork(admin, id, " Too dark ")).ok).toBe(true);
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: false, moderation_status: "rejected", review_note: "Too dark", reviewed_by: admin.id, reviewed_at: expect.any(Date) });
  await vi.waitFor(() => expect(sendEmail).toHaveBeenCalled());
  expect(sendEmail.mock.calls[0][0]).toEqual([artist.email]);
  expect(sendEmail.mock.calls[0][1].subject).toBe("About “Hills”");
  expect((await turnDownArtwork(admin, id, "Again")).ok).toBe(false);
});

test("nothing public is turned down, and a reason is needed", async () => {
  const shown = await piece({ published: true, slot: 0 });
  expect((await turnDownArtwork(admin, shown.id, "No")).ok).toBe(false);
  expect((await turnDownArtist(admin, artist.id, "No")).ok).toBe(false);
  expect((await turnDownArtist(admin, admin.id, "No")).ok).toBe(false);
  for (const note of [" ", "x".repeat(501), null as never]) expect((await turnDownArtist(admin, waiting.id, note)).ok).toBe(false);
  expect(await db().profiles.count({ where: { rejected_at: { not: null } } })).toBe(0);
  expect(sendEmail).not.toHaveBeenCalled();
});

test("a decision stands when the email fails", async () => {
  sendEmail.mockResolvedValue(false);
  expect((await turnDownArtist(admin, waiting.id, "No")).ok).toBe(true);
  expect((await db().profiles.findUniqueOrThrow({ where: { id: waiting.id } })).rejected_at).not.toBeNull();
});

test("editing changes the details, and never the frame, picture or address", async () => {
  const { id } = await piece({ published: true, room: 1, slot: 3 });
  const before = await db().artworks.findUniqueOrThrow({ where: { id } });
  expect(await editArtwork(admin, edit(id, { profileId: artist.id, slug: "x", room: 2, slot: 9, image_path: "b.jpeg", published: false }))).toEqual({ ok: true, data: null });
  const after = await db().artworks.findUniqueOrThrow({ where: { id } });
  expect(after).toMatchObject({ title: "Charcoal hills", artist_credit: "Lerato M.", category: "Drawing", medium: "Drawing", description: "Dawn.", credited_profile_id: artist.id, height_cm: null });
  expect([Number(after.width_cm), Number(after.price_amount)]).toEqual([40.5, 900]);
  for (const key of ["slug", "room", "slot", "image_path", "thumb_path", "published", "artist_id", "currency"] as const) expect(after[key]).toEqual(before[key]);
});

test("a status is only saved when it was changed", async () => {
  const { id } = await piece({ published: true, slot: 0, status: "sold" });
  expect((await editArtwork(admin, edit(id))).ok).toBe(true);
  expect((await db().artworks.findUniqueOrThrow({ where: { id } })).status).toBe("sold");
  expect((await editArtwork(admin, edit(id, { status: "available" }))).ok).toBe(true);
  expect((await db().artworks.findUniqueOrThrow({ where: { id } })).status).toBe("available");
});

test("a link to an artist who isn't approved can stay, but not be made", async () => {
  const [linked, free] = [await piece({ published: true, slot: 0, credited_profile_id: waiting.id }), await piece({ published: true, slot: 1 })];
  expect((await editArtwork(admin, edit(linked.id, { profileId: waiting.id }))).ok).toBe(true);
  expect((await stored(linked.id))?.credited_profile_id).toBe(waiting.id);
  expect(await editArtwork(admin, edit(free.id, { profileId: waiting.id }))).toEqual({ ok: false, error: "Choose an approved artist profile, or credit by name only." });
  expect((await stored(free.id))?.credited_profile_id).toBeNull();
});

test("a wrong edit, or one of a piece that isn't on show, changes nothing", async () => {
  const [shown, hidden] = [await piece({ published: true, slot: 0 }), await piece()];
  for (const wrong of [{ title: " " }, { category: "Nonsense" }, { width_cm: 0 }, { price_amount: -1 }, { status: "stolen" }, { profileId: "nonsense" }]) {
    expect((await editArtwork(admin, edit(shown.id, wrong))).ok, JSON.stringify(wrong)).toBe(false);
  }
  expect((await editArtwork(admin, edit(hidden.id))).ok).toBe(false);
  expect(await db().artworks.count({ where: { title: "Hills" } })).toBe(2);
});

test("an old list can't overturn someone else's refusal", async () => {
  await turnDownArtist(admin, waiting.id, "No");
  expect((await approveArtist(admin, waiting.id, true)).ok).toBe(false);
  expect(await db().profiles.findUnique({ where: { id: waiting.id } })).toMatchObject({ approved: false, rejection_reason: "No" });
  expect((await approveArtist(admin, waiting.id, true, true)).ok).toBe(true);
  const { id } = await piece();
  await turnDownArtwork(admin, id, "Too dark");
  expect(await publishArtwork(admin, placing(id))).toMatchObject({ ok: false, error: expect.stringMatching(/Refresh/) });
  expect(await db().artworks.findUnique({ where: { id } })).toMatchObject({ published: false, review_note: "Too dark" });
  expect((await publishArtwork(admin, placing(id, { wasTurnedDown: true }))).ok).toBe(true);
});

test("a piece that is turned down leaves its frame to another", async () => {
  const [old, next] = [await piece({ published: true, slot: 0 }), await piece()];
  await takeDownArtwork(admin, old.id);
  await turnDownArtwork(admin, old.id, "No");
  await publishArtwork(admin, placing(next.id));
  expect((await stored(next.id))?.slot).toBe(0);
});
