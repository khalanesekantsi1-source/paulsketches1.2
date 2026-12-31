import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Asked of the database on this computer, because GitHub refuses any file with a secret key in it, even one for tests. */
function localSecretKey(): string {
  try {
    return JSON.parse(execSync("supabase status -o json", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })).SECRET_KEY;
  } catch {
    throw new Error("The database on this computer isn’t running. Start it with `pnpm db:start`.");
  }
}

// The tests that need a database. They empty it, so they only ever use the one on this computer: `pnpm db:start`, then
// `pnpm db:migrate`. Settings meant for the site are replaced here, never read.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["{app,components,lib}/**/*.db.test.ts"],
    globalSetup: "./lib/testing/setup.ts",
    env: {
      DATABASE_URL: "postgresql://site:site@127.0.0.1:56322/postgres",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:56321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH",
      SUPABASE_SECRET_KEY: localSecretKey(),
      BETTER_AUTH_SECRET: "only-for-tests-only-for-tests-only-for-tests",
      SITE_URL: "http://localhost:3210",
    },
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
