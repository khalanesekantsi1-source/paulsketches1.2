import { defineConfig } from "prisma/config";

// Changing tables needs the database owner's password, which the site itself never has. So the commands read
// MIGRATE_DATABASE_URL, the site reads DATABASE_URL, and without either they mean the database on this computer.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Left from an older version of the site. Nothing uses them, and `pnpm db:plan` leaves them alone.
  experimental: { externalTables: true },
  tables: { external: ["public.artists", "public.artist_private", "public.artist_emails"] },
  datasource: { url: process.env.MIGRATE_DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:56322/postgres" },
});
