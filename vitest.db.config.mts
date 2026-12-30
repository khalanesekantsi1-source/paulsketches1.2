import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The tests that need a database. They write to it and empty tables, so they only ever run against the one on this computer.
process.env.DATABASE_URL ||= "postgresql://postgres:postgres@127.0.0.1:56322/postgres";
const { hostname } = new URL(process.env.DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(hostname)) {
  throw new Error(`These tests change the database, so DATABASE_URL must be on this computer, not ${hostname}.`);
}

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: { include: ["{app,components,lib}/**/*.db.test.ts"], fileParallelism: false, testTimeout: 20_000 },
});
