import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations need a direct (non-pooled) connection.
// Order: DATABASE_URL_UNPOOLED (Neon's name) → DIRECT_URL → DATABASE_URL with Neon's
// "-pooler" host suffix removed (Neon's direct host is the same host without it).
function resolveMigrationUrl(): string {
  const explicit = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL;
  if (explicit) return explicit;

  const pooled = process.env.DATABASE_URL;
  // `prisma generate` (run on npm install, also in CI) needs no database; a placeholder lets it run,
  // while migrate commands fail with a connection error that names this host.
  if (!pooled) return "postgresql://DATABASE_URL-is-not-set@localhost:5432/unset";

  const url = new URL(pooled);
  url.hostname = url.hostname.replace("-pooler.", ".");
  return url.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveMigrationUrl(),
  },
});
