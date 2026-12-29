import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, expect, test, vi } from "vitest";
import photoUrl from "../photos";
import { imageUrl, loadWorks, originalUrl, toWork, withNews } from "./works";

const row = {
  id: "1", slug: "a-work", title: "A work", category: "Drawing", medium: "Pencil",
  width_cm: "30.5", height_cm: 40, status: "available", room: 2, slot: 3, image_path: "artist/a.jpg",
  description: "About it", price_amount: "1500.00", currency: "LSL", artist_id: "owner",
};

afterEach(() => vi.unstubAllEnvs());

test("a complete row", () =>
  expect(toWork({ ...row, artist_credit: "Credit" }, {})).toEqual({
    id: "1", slug: "a-work", title: "A work", artistName: "Credit", category: "Drawing", medium: "Pencil",
    widthCm: 30.5, heightCm: 40, status: "available", room: 2, slot: 3, imagePath: "artist/a.jpg", isCopy: false,
    description: "About it", price: 1500, currency: "LSL", artistId: "owner", profileId: null,
  }));

test("an artist's page is linked only when it can be read", () => {
  const credited = { ...row, credited_profile_id: "p1" };
  expect(toWork(credited, { p1: "Profile" }).profileId).toBe("p1");
  expect(toWork(credited, {}).profileId).toBeNull();
});

test("a missing price stays missing, and free is not missing", () => {
  expect(toWork({ ...row, price_amount: null }, {}).price).toBeNull();
  expect(toWork({ ...row, price_amount: 0 }, {}).price).toBe(0);
});

test("artist name falls back in order", () => {
  expect(toWork({ ...row, artist_credit: "Credit" }, { p1: "Profile" }).artistName).toBe("Credit");
  expect(toWork({ ...row, artist_credit: null, credited_profile_id: "p1" }, { p1: "Profile" }).artistName).toBe("Profile");
  expect(toWork({ ...row, artist_credit: " ", credited_profile_id: null }, {}).artistName).toBe("Basotho artist");
});

test("bad sizes and rooms are made safe", () => {
  expect(toWork({ ...row, width_cm: "0", height_cm: null, room: 9 }, {})).toMatchObject({ widthCm: null, heightCm: null, room: 0 });
  expect(toWork({ ...row, width_cm: "wide", height_cm: -4, room: null, slot: null, image_path: "" }, {}))
    .toMatchObject({ widthCm: null, heightCm: null, room: 0, slot: null, imagePath: null });
});

test("artwork images are found by their path in storage", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.test");
  expect(originalUrl("artist/my work.jpg")).toBe("https://db.example.test/storage/v1/object/public/artworks/artist/my%20work.jpg");
});

test("the gallery's images are resized", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.test");
  expect(imageUrl("artist/a.jpg", 1080)).toBe(photoUrl({ src: originalUrl("artist/a.jpg"), width: 1080 }));
});

/** Answers each table query with a fixed result, however it is filtered. */
function fakeDb(tables: Record<string, { data: unknown; error: unknown }>) {
  return { from: (table: string) => ({ select: () => ({ eq: async () => tables[table] }) }) } as unknown as SupabaseClient;
}

test("works are loaded with their artists' names", async () => {
  const { works, failed } = await loadWorks(fakeDb({
    artworks: { data: [{ ...row, credited_profile_id: "p1" }], error: null },
    profiles: { data: [{ id: "p1", display_name: "Thabo" }], error: null },
  }));
  expect(failed).toBe(false);
  expect(works.map((w) => w.artistName)).toEqual(["Thabo"]);
});

test("a database error is reported, not thrown", async () =>
  expect(await loadWorks(fakeDb({
    artworks: { data: null, error: { message: "no" } },
    profiles: { data: null, error: null },
  }))).toEqual({ works: [], failed: true }));

test("works still load when names don't", async () => {
  const { works, failed } = await loadWorks(fakeDb({
    artworks: { data: [row], error: null },
    profiles: { data: null, error: { message: "no" } },
  }));
  expect(failed).toBe(false);
  expect(works[0].artistName).toBe("Basotho artist");
});

test("news about a hung piece shows without moving, resizing or removing anything", () => {
  const hung = [toWork({ ...row, id: "1" }, {}), toWork({ ...row, id: "2" }, {})];
  const latest = [
    toWork({ ...row, id: "1", status: "sold", title: "Renamed", room: 0, slot: 9, width_cm: 200 }, {}),
    toWork({ ...row, id: "3" }, {}),
  ];
  const [first, second, ...others] = withNews(hung, latest);
  expect(first).toEqual({ ...hung[0], status: "sold", title: "Renamed" });
  expect(second).toBe(hung[1]);
  expect(others).toEqual([]);
});
