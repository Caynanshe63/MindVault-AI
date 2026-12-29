import { existsSync } from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env, isProduction } from "./config/env.js";
import { healthRouter } from "./routes/health.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { notesRouter } from "./modules/notes/notes.routes.js";
import { collectionsRouter } from "./modules/collections/collections.routes.js";
import { tagsRouter } from "./modules/tags/tags.routes.js";
import { bookmarksRouter } from "./modules/bookmarks/bookmarks.routes.js";
import { documentsRouter } from "./modules/documents/documents.routes.js";
import { libraryRouter } from "./modules/library/library.routes.js";
import { activityRouter } from "./modules/activity/activity.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { accountRouter } from "./modules/account/account.routes.js";
import { aiRouter } from "./modules/ai/ai.routes.js";
import { insightsRouter } from "./modules/insights/insights.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { originCheck } from "./middleware/origin-check.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // behind Nginx in production

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(originCheck);

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/notes", notesRouter);
  app.use("/api/collections", collectionsRouter);
  app.use("/api/tags", tagsRouter);
  app.use("/api/bookmarks", bookmarksRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/library", libraryRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/account", accountRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/insights", insightsRouter);
  app.use("/api/admin", adminRouter);

  if (isProduction && env.SERVE_FRONTEND) serveFrontend(app);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

/**
 * In production the API also serves the built React app, so the whole product is one
 * service on one origin (no CORS, first-party cookies). Hashed assets cache forever;
 * index.html is always revalidated so a deploy reaches users immediately.
 */
function serveFrontend(app: express.Express) {
  const root = path.resolve(env.STATIC_DIR);
  const indexHtml = path.join(root, "index.html");
  if (!existsSync(indexHtml)) {
    console.warn(`No frontend build at ${root}; serving the API only.`);
    return;
  }

  app.use(
    express.static(root, {
      index: false,
      setHeaders: (res, file) => {
        res.setHeader("Cache-Control", file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );

  // Client-side routes (/notes, /ai-assistant, ...) all load the app shell.
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexHtml);
  });
}
