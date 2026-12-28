import { describe, expect, test } from "vitest";
import { bento, byLatestWork, isBy, type Credit, type Tile } from "./artists";

const work = (over: Partial<Credit>): Credit => ({ artist_id: "gallery", artist_credit: null, credited_profile_id: null, ...over });
const calvin = { id: "calvin", display_name: "Professor calvin " };
const gallery = { id: "gallery", display_name: "Sekantsi Khalane" };

describe("whose work it is", () => {
  test("a linked profile settles it, whatever the credit says", () => {
    expect(isBy(calvin, work({ credited_profile_id: "calvin", artist_credit: "P. Calvin" }))).toBe(true);
    expect(isBy(gallery, work({ credited_profile_id: "calvin", artist_credit: "Sekantsi Khalane" }))).toBe(false);
  });

  test("otherwise the credited name does, however it is typed", () => {
    expect(isBy(calvin, work({ artist_credit: " PROFESSOR Calvin" }))).toBe(true);
    expect(isBy(gallery, work({ artist_credit: "Professor Calvin" }))).toBe(false);
  });

  test("work nobody is credited for belongs to whoever uploaded it", () => {
    expect(isBy(gallery, work({}))).toBe(true);
    expect(isBy(gallery, work({ artist_credit: "MARTIN" }))).toBe(false);
  });

  test("an artist without a name is never matched by an empty credit", () =>
    expect(isBy({ id: "x", display_name: " " }, work({ artist_credit: " " }))).toBe(false));
});

test("artists with the newest work come first, and those without work last", () => {
  const kevin = { id: "kevin", display_name: "Kevin " };
  const list = byLatestWork([kevin, gallery, calvin], [work({ credited_profile_id: "calvin" }), work({}), work({ artist_credit: "Professor Calvin" })]);
  expect(list.map(({ artist, works }) => [artist.id, works.length])).toEqual([["calvin", 2], ["gallery", 1], ["kevin", 0]]);
});

/** Lays tiles out as a browser does with `grid-auto-flow: dense`, and returns the rows. */
function layOut(tiles: Tile[], columns: 2 | 4): (number | undefined)[][] {
  const rows: (number | undefined)[][] = [];
  tiles.forEach((tile, i) => {
    const [across, down] = columns === 4 ? tile.wide : tile.narrow;
    const fixed = columns === 4 && tile.right ? columns - across : null;
    for (let row = 0; ; row++) {
      const start = Array.from({ length: columns - across + 1 }, (_, c) => c)
        .filter((c) => fixed === null || c === fixed)
        .find((c) => Array.from({ length: down }).every((_, d) => Array.from({ length: across }).every((_, a) => rows[row + d]?.[c + a] === undefined)));
      if (start === undefined) continue;
      for (let d = 0; d < down; d++) for (let a = 0; a < across; a++) (rows[row + d] ??= Array(columns).fill(undefined))[start + a] = i;
      return;
    }
  });
  return rows;
}

describe.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 23])("%i artists", (n) => {
  const tiles = bento(n);

  test.each([2, 4] as const)("leave no hole in %i columns", (columns) => {
    const cells = layOut(tiles, columns).flatMap((row) => Array.from(row));
    expect(cells).not.toContain(undefined);
    expect(new Set(cells).size).toBe(n);
  });

  test("have tiles of more than one size, once there are three", () =>
    expect(new Set(tiles.map(({ wide }) => wide.join())).size).toBeGreaterThan(n > 2 ? 1 : 0));
});

test("nobody means no tiles", () => expect(bento(0)).toEqual([]));
