import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["{app,components,lib}/**/*.test.{ts,tsx}"],
    // These need the local database: `pnpm test:db`.
    exclude: [...configDefaults.exclude, "**/*.db.test.ts"],
  },
});
