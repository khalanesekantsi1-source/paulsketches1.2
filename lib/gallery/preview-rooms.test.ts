import { expect, test } from "vitest";
import { pageSlug, sourceId, withPreviewRooms } from "./preview-rooms";
import type { GalleryWork, RoomId } from "./types";

const work = (id: string, room: RoomId, category: string): GalleryWork => ({
  id, slug: id, title: id, artistName: "Artist", category, medium: null, widthCm: null, heightCm: null,
  status: "available", room, slot: 0, imagePath: `${id}.jpg`, isCopy: false,
  description: null, price: null, currency: "LSL", artistId: "owner", profileId: null,
});
const nineCorridorWorks = Array.from({ length: 9 }, (_, i) => work(`w${i}`, 0, i % 3 ? "Drawing" : "Painting"));
const inRoom = (room: RoomId) => work("real", room, "Sculpture");

test("development fills empty rooms with 7, 12 and 19 copies", () => {
  const all = withPreviewRooms(nineCorridorWorks, "development");
  expect([1, 2, 3].map((r) => all.filter((x) => x.room === r).length)).toEqual([7, 12, 19]);
  expect(all.filter((x) => x.isCopy)).toHaveLength(38);
  expect(new Set(all.map((x) => x.id)).size).toBe(47);
  expect(all.filter((x) => x.room === 1).map((x) => x.category)).toEqual([...Array(6).fill("Drawing"), "Painting"]);
});

test("copies come after the real works, which are unchanged", () =>
  expect(withPreviewRooms(nineCorridorWorks, "development").slice(0, 9)).toEqual(nineCorridorWorks));

test("a room with real work is left alone", () =>
  expect(withPreviewRooms([...nineCorridorWorks, inRoom(2)], "development").filter((x) => x.room === 2)).toHaveLength(1));

test.each(["production", "test", undefined])("never in %s", (env) =>
  expect(withPreviewRooms(nineCorridorWorks, env)).toEqual(nineCorridorWorks));

test("nothing published means nothing to copy", () => expect(withPreviewRooms([], "development")).toEqual([]));

test("each copy can be visited on its own but links to the real page", () => {
  const all = withPreviewRooms(nineCorridorWorks, "development");
  expect(new Set(all.map((x) => x.slug)).size).toBe(47);
  const pages = new Set(nineCorridorWorks.map((x) => x.slug));
  all.forEach((x) => expect(pages.has(pageSlug(x))).toBe(true));
  const ids = new Set(nineCorridorWorks.map((x) => x.id));
  all.forEach((x) => expect(ids.has(sourceId(x))).toBe(true));
});
