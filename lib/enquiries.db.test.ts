import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import type { Viewer } from "./auth/viewer";
import { db } from "./db";
import { emptyDatabase, makePerson } from "./testing/database";

const sendEmail = vi.hoisted(() => vi.fn());
vi.mock("./email/send", () => ({ sendEmail }));
const { sendEnquiry } = await import("./enquiries");

let artist: Viewer, admin: Viewer, waiting: Viewer;
beforeEach(async () => {
  vi.unstubAllEnvs();
  sendEmail.mockReset().mockResolvedValue(true);
  await emptyDatabase();
  artist = await makePerson({ name: "Lerato", email: "lerato@example.com" });
  admin = await makePerson({ name: "Paul", role: "admin", email: "paul@example.com" });
  waiting = await makePerson({ name: "New", approved: false });
});

const piece = (owner = artist, published = true) =>
  db().artworks.create({ data: { artist_id: owner.id, title: "Blue hills", slug: randomUUID(), image_path: "a.jpeg", published }, select: { id: true } });
const visitor = { name: " Neo ", email: " neo@example.com ", message: " Is it still for sale? " };
const asking = (artworkId: string, more: object = {}) => ({ kind: "artwork" as const, artworkId, ...visitor, wantsToBuy: true, ...more });
const commission = (more: object = {}) => ({ kind: "commission" as const, ...visitor, artForm: "Painting", size: "Larger", neededBy: "", files: [], ...more });
const saved = () => db().inquiries.findMany({ select: { kind: true, artwork_id: true, artist_id: true, name: true, email: true, message: true, details: true, state: true } });
const emailed = async () => (await vi.waitFor(() => (expect(sendEmail).toHaveBeenCalled(), sendEmail.mock.calls[0])));

test("the artist comes from the artwork, not from the visitor", async () => {
  const { id } = await piece();
  expect(await sendEnquiry(asking(id, { artist_id: admin.id, artistId: admin.id, state: "closed" }))).toEqual({ ok: true, data: null });
  expect(await saved()).toEqual([
    { kind: "artwork", artwork_id: id, artist_id: artist.id, name: "Neo", email: "neo@example.com", message: "Is it still for sale?", details: { wants_to_buy: "yes" }, state: "new" },
  ]);
});

test("an unpublished piece, or one by an unapproved artist, is refused", async () => {
  for (const id of [(await piece(artist, false)).id, (await piece(waiting)).id, randomUUID(), "nonsense"]) expect((await sendEnquiry(asking(id))).ok).toBe(false);
  expect(await saved()).toEqual([]);
  expect(sendEmail).not.toHaveBeenCalled();
});

test("the artist is emailed, with the visitor's address to reply to", async () => {
  await sendEnquiry(asking((await piece()).id));
  const [to, message, replyTo] = await emailed();
  expect([to, replyTo]).toEqual([["lerato@example.com"], "neo@example.com"]);
  expect(message.subject).toBe("Neo asked about Blue hills");
  for (const part of ["Is it still for sale?", "would like to buy", "/studio"]) expect(message.text).toContain(part);
});

test("a commission is emailed to every administrator", async () => {
  await makePerson({ role: "admin", email: "second@example.com" });
  const files = [`incoming/${randomUUID()}.png`];
  expect((await sendEnquiry(commission({ neededBy: "2027-03-01", files }))).ok).toBe(true);
  const [to, message] = await emailed();
  expect([...to].sort()).toEqual(["paul@example.com", "second@example.com"]);
  for (const part of ["Is it still for sale?", "Painting", "Larger", "1 March 2027", "1 picture", "/admin/enquiries"]) expect(message.text).toContain(part);
  expect(await saved()).toMatchObject([{ kind: "commission", artwork_id: null, artist_id: null, details: { art_form: "Painting", size: "Larger", needed_by: "2027-03-01", files } }]);
});

test("NOTICES_TO replaces every recipient", async () => {
  vi.stubEnv("NOTICES_TO", "tests@example.com");
  await sendEnquiry(asking((await piece()).id));
  expect((await emailed())[0]).toEqual(["tests@example.com"]);
  sendEmail.mockClear();
  await sendEnquiry(commission());
  expect((await emailed())[0]).toEqual(["tests@example.com"]);
});

test("staging without NOTICES_TO emails nobody", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("STAGING", "1");
  expect((await sendEnquiry(asking((await piece()).id))).ok).toBe(true);
  await vi.waitFor(() => expect(log).toHaveBeenCalled());
  expect(sendEmail).not.toHaveBeenCalled();
  log.mockRestore();
});

test("the enquiry is saved and answers ok when sendEmail answers false", async () => {
  sendEmail.mockResolvedValue(false);
  expect((await sendEnquiry(asking((await piece()).id))).ok).toBe(true);
  expect(await saved()).toHaveLength(1);
});

test("the visitor doesn't wait for the email", async () => {
  sendEmail.mockReturnValue(new Promise(() => {}));
  expect((await sendEnquiry(commission())).ok).toBe(true);
});

test("files outside incoming/ are refused", async () => {
  for (const files of [["other/a.png"], ["incoming/../a.png"], ["incoming/a.png", 3], "incoming/a.png", Array(6).fill("incoming/a.png")]) {
    expect((await sendEnquiry(commission({ files }))).ok, JSON.stringify(files)).toBe(false);
  }
  expect(await saved()).toEqual([]);
});

test("an enquiry with something wrong in it is refused", async () => {
  const { id } = await piece();
  for (const wrong of [{ name: "" }, { name: "x".repeat(101) }, { email: "nobody" }, { email: "a@b.co, c@d.co" }, { email: `${"x".repeat(250)}@b.co` }, { message: "x".repeat(2001) }]) {
    expect((await sendEnquiry(asking(id, wrong))).ok, JSON.stringify(wrong).slice(0, 40)).toBe(false);
  }
  for (const wrong of [{ message: " " }, { artForm: "Nonsense" }, { size: "x".repeat(61) }, { neededBy: "soon" }]) expect((await sendEnquiry(commission(wrong))).ok).toBe(false);
  expect((await sendEnquiry({ ...asking(id), kind: "general" } as never)).ok).toBe(false);
  expect(await saved()).toEqual([]);
});
