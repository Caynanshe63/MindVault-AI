import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations need a direct (non-pooled) connection.
// Order: DATABASE_URL_UNPOOLED (Neon's name) → DIRECT_URL → DATABASE_URL with Neon's
// "-pooler" host suffix removed (Neon's direct host is the same host without it).
function resolveMigrationUrl(): string {
  const explicit = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL;
  if (explicit) return explicit;

  const pooled = process.env.DATABASE_URL;
  if (!pooled) throw new Error("DATABASE_URL is not set");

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
