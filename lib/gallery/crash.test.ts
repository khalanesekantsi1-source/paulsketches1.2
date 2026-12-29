import { afterEach, beforeEach, expect, test, vi } from "vitest";

/** A browser tab, which outlives the pages in it. */
let kept: Map<string, string>;
let page: EventTarget & { visibilityState: string };

/** A page freshly opened in the tab. */
async function openPage() {
  vi.resetModules();
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", new EventTarget());
  return import("./crash");
}
const hide = (state: "hidden" | "visible") => {
  page.visibilityState = state;
  page.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

test("a page that vanished with the gallery open is noticed by the next one, once", async () => {
  const first = await openPage();
  expect(first.crashedBefore()).toBe(false);
  first.watchForCrash();
  const second = await openPage();
  expect(second.crashedBefore()).toBe(true);
  expect(second.crashedBefore()).toBe(true);
  expect((await openPage()).crashedBefore()).toBe(false);
});

test("leaving or reloading is not a crash", async () => {
  (await openPage()).watchForCrash();
  window.dispatchEvent(new Event("pagehide"));
  expect((await openPage()).crashedBefore()).toBe(false);
});

test("nor is a page the phone puts away in the background", async () => {
  (await openPage()).watchForCrash();
  hide("hidden");
  expect((await openPage()).crashedBefore()).toBe(false);
});

test("coming back to it starts the watch again", async () => {
  (await openPage()).watchForCrash();
  hide("hidden");
  hide("visible");
  expect((await openPage()).crashedBefore()).toBe(true);
});

test("the watch ends with the gallery", async () => {
  const stop = (await openPage()).watchForCrash();
  stop();
  hide("visible");
  expect((await openPage()).crashedBefore()).toBe(false);
});
