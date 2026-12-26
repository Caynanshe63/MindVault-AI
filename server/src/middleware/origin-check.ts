import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { HttpError } from "../lib/http-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** True when the Origin header names this very host (the app served by this server). */
function isSameHost(origin: string, host: string | undefined): boolean {
  try {
    return host !== undefined && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * CSRF defence in depth (on top of SameSite=Lax cookies): reject state-changing
 * requests whose Origin header names a site other than our frontend. The frontend is
 * either CLIENT_URL (separate dev server) or this server itself (production), so hosts
 * that do not announce their public URL need no extra configuration.
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  if (origin && origin !== env.CLIENT_URL && !isSameHost(origin, req.host)) {
    throw HttpError.forbidden("Cross-origin request rejected");
  }
  next();
};
