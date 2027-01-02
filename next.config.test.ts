import { unstable_getResponseFromNextConfig as respond } from "next/experimental/testing/server";
import { expect, test } from "vitest";
import nextConfig from "./next.config";

const LIVE = "https://paulsketches12.vercel.app";
const redirectOf = async (url: string) => (await respond({ url, nextConfig })).headers.get("location");

test.each([
  "https://paulsketches.dartcloud.tech",
  "https://staging.paulsketches.dartcloud.tech",
  "https://paulsketches-staging.dartcloud.tech",
  "http://paulsketches.dartcloud.tech",
  "https://paulsketches12-git-staging.vercel.app",
  "https://example.com",
])("%s leads to the same page on the live site", async (origin) => {
  expect(await redirectOf(origin + "/")).toBe(LIVE + "/");
  expect(await redirectOf(origin + "/artists/one?from=email")).toBe(LIVE + "/artists/one?from=email");
});

// The live site would otherwise redirect to itself forever, and Docker would think the site is down.
test.each([LIVE, "http://localhost:3210", "http://127.0.0.1:3000", "http://192.168.1.20:3210"])("%s stays where it is", async (origin) => {
  expect(await redirectOf(origin + "/health")).toBe(null);
});
