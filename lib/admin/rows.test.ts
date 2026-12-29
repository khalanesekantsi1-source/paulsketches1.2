import { expect, test } from "vitest";
import { allRows } from "./rows";

const table = (size: number) => async (from: number, to: number) => ({
  data: Array.from({ length: size }, (_, i) => i).slice(from, to + 1),
  error: null,
});

test("everything is fetched, although the database hands out a thousand rows at a time", async () => {
  expect((await allRows<number>(table(2_500))).rows).toHaveLength(2_500);
  expect((await allRows<number>(table(1_000))).rows).toHaveLength(1_000);
  expect(await allRows<number>(table(0))).toEqual({ rows: [], error: null, isCut: false });
});

test("a very long history is cut short, and says so", async () => {
  const { rows, isCut } = await allRows<number>(table(50_000));
  expect(rows).toHaveLength(20_000);
  expect(isCut).toBe(true);
});

test("a failure is reported", async () => {
  expect(await allRows(async () => ({ data: null, error: { message: "offline" } }))).toEqual({ rows: [], error: "offline", isCut: false });
});
