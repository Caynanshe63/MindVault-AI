import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  /** The app's public origin. Render and Netlify announce theirs; elsewhere set it. */
  CLIENT_URL: z.url().default(process.env.RENDER_EXTERNAL_URL ?? process.env.URL ?? "http://localhost:5173"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  /** Uploaded files live here, outside any publicly served directory. */
  STORAGE_DIR: z.string().default("storage"),
  /** "local" keeps files on disk; "database" keeps them in Postgres for hosts without a persistent disk. */
  STORAGE_DRIVER: z.enum(["local", "database"]).default("local"),
  /** Built frontend to serve from the API in production (one service, one origin). */
  STATIC_DIR: z.string().default("../dist"),
  /** "false" where the host serves the frontend itself (Netlify's CDN). */
  SERVE_FRONTEND: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  /** Optional cap on uploads, in MB, for hosts that limit request bodies. */
  MAX_UPLOAD_MB: z.coerce.number().positive().optional(),

  /**
   * Outgoing email (password reset links). Gmail: SMTP_USER is the address, SMTP_PASS a Google
   * App Password. Without both, "Forgot password" reports that email is not set up.
   */
  SMTP_HOST: z.string().trim().min(1).default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),
  /** Google shows App Passwords in groups of four with spaces; the spaces are not part of it. */
  SMTP_PASS: z
    .string()
    .optional()
    .transform((v) => v?.replace(/\s+/g, "") || undefined),
  /** Sender shown to users; defaults to "MindVault AI <SMTP_USER>". */
  MAIL_FROM: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),

  /** AI provider. "mock" is a deterministic offline stand-in for development and tests only. */
  AI_PROVIDER: z.enum(["gemini", "mock"]).default("gemini"),
  /** Without a key the AI features report "not configured"; everything else keeps working. */
  GEMINI_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.5-flash-lite"),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default("gemini-embedding-001"),
}).refine((e) => !(e.NODE_ENV === "production" && e.AI_PROVIDER === "mock"), {
  message: "AI_PROVIDER=mock is not allowed in production",
  path: ["AI_PROVIDER"],
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
