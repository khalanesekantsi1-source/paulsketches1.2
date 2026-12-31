import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/lib/db";
import { emptyDatabase, makePerson } from "@/lib/testing/database";
import { hashPassword } from "./passwords";

const asked = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => asked.headers, cookies: async () => ({ set() {} }) }));
vi.mock("next/navigation", () => ({ unstable_rethrow() {}, redirect: (to: string) => { throw new Error("redirect " + to); } }));
const { answer } = await import("./auth");
const { canSubmit, getViewer, isAdminLooking } = await import("./viewer");
const { loadQueue, requireAdmin } = await import("@/lib/admin/session");
const { GET } = await import("@/app/api/viewer/route");

const sendCookie = (cookie: string) => (asked.headers = new Headers(cookie ? { cookie } : {}));

/** Signs someone in for real, so that the cookie is what a browser would send. */
async function signInAs(person: Parameters<typeof makePerson>[0]) {
  const made = await makePerson(person);
  await db().account.create({ data: { userId: made.id, providerId: "credential", accountId: made.id, password: await hashPassword("right one") } });
  const response = await answer(
    new Request("http://localhost:3210/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3210" },
      body: JSON.stringify({ email: made.email, password: "right one" }),
    }),
  );
  sendCookie(response.headers.getSetCookie().map((each) => each.split(";")[0]).join("; "));
  return made;
}

beforeEach(async () => {
  await emptyDatabase();
  sendCookie("");
});

test("a visitor without a session never touches the account database", async () => {
  const global = globalThis as { paulssketchesDb?: unknown; paulssketchesAuth?: unknown };
  const kept = { db: global.paulssketchesDb, auth: global.paulssketchesAuth };
  global.paulssketchesDb = global.paulssketchesAuth = undefined;
  vi.stubEnv("DATABASE_URL", "");
  try {
    sendCookie("theme=light; sb-old-auth-token=x");
    expect(await getViewer()).toBeNull();
    expect(await isAdminLooking()).toBe(false);
  } finally {
    vi.unstubAllEnvs();
    global.paulssketchesDb = kept.db;
    global.paulssketchesAuth = kept.auth;
  }
});

test("a made-up session is nobody", async () => {
  sendCookie("better-auth.session_token=made.up");
  expect(await getViewer()).toBeNull();
});

test("an artist and an administrator are told apart", async () => {
  const artist = await signInAs({ name: "Lerato", approved: false });
  expect(await getViewer()).toEqual({ id: artist.id, email: artist.email, name: "Lerato", role: "artist", approved: false });
  expect(await isAdminLooking()).toBe(false);
  const admin = await signInAs({ name: "Paul", role: "admin" });
  expect(await getViewer()).toEqual({ id: admin.id, email: admin.email, name: "Paul", role: "admin", approved: true });
  expect(await isAdminLooking()).toBe(true);
});

test("someone whose profile is missing may do nothing", async () => {
  const { id } = await signInAs({ role: "admin" });
  await db().profiles.delete({ where: { id } });
  expect(await getViewer()).toMatchObject({ role: "artist", approved: false });
});

test("approved artists and administrators may send in work", () => {
  const viewer = { id: "1", email: "", name: "", role: "artist", approved: true } as const;
  expect(canSubmit(viewer)).toBe(true);
  expect(canSubmit({ ...viewer, approved: false })).toBe(false);
  expect(canSubmit({ ...viewer, role: "admin", approved: false })).toBe(true);
});

test("the header still shows when accounts can't be reached", async () => {
  await signInAs({ role: "admin" });
  const reach = vi.spyOn(db().profiles, "findUnique").mockRejectedValue(new Error("offline"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await isAdminLooking()).toBe(false);
  expect(log).toHaveBeenCalled();
  reach.mockRestore();
  log.mockRestore();
});

test("only an administrator gets to the admin pages", async () => {
  await expect(requireAdmin()).rejects.toThrow("redirect /sign-in");
  await signInAs({});
  await expect(requireAdmin()).rejects.toThrow("redirect /studio");
  await expect(loadQueue()).rejects.toThrow("redirect /studio");
  await signInAs({ role: "admin" });
  expect((await requireAdmin()).role).toBe("admin");
});

test("the queue counts what waits", async () => {
  await signInAs({ role: "admin" });
  const waiting = await makePerson({ approved: false });
  await db().artworks.create({ data: { artist_id: waiting.id, title: "A", slug: "a", image_path: "a" }, select: { id: true } });
  const refused = await makePerson({ approved: false });
  await db().profiles.update({ where: { id: refused.id }, data: { turned_down_at: new Date() } });
  await db().artworks.create({ data: { artist_id: refused.id, title: "B", slug: "b", image_path: "b", moderation_status: "rejected" }, select: { id: true } });
  await db().community_posts.create({ data: { author_id: waiting.id, body: "Hello" } });
  await db().inquiries.createMany({ data: [{ name: "Ana", email: "a@example.com" }, { name: "Ben", email: "b@example.com", state: "closed" }] });
  expect(await loadQueue()).toEqual({ artworks: 1, artists: 1, posts: 1, enquiries: 1 });
});

test("the browser learns only who is looking, and nobody keeps the answer", async () => {
  const nobody = await GET();
  expect(await nobody.json()).toEqual({ id: null, isAdmin: false });
  const { id } = await signInAs({ role: "admin" });
  const response = await GET();
  expect(await response.json()).toEqual({ id, isAdmin: true });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});
