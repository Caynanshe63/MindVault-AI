import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { SESSION_COOKIE, clearSessionCookie, setSessionCookie, validateSessionToken } from "../lib/session.js";
import type { AuthUser } from "../modules/auth/auth.service.js";
import { toAuthUser } from "../modules/auth/auth.service.js";

declare global {
  namespace Express {
    interface Request {
      auth?: { user: AuthUser; sessionId: string };
    }
  }
}

/** Requires a valid session; attaches `req.auth`. Every owned-data route must sit behind this. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || token.length === 0) {
    throw HttpError.unauthorized();
  }

  const session = await validateSessionToken(token);
  if (!session) {
    clearSessionCookie(res);
    throw HttpError.unauthorized("Your session has expired. Please log in again.");
  }

  // Keep the browser cookie's expiry in step with sliding renewal.
  setSessionCookie(res, token, session.expiresAt);

  req.auth = { user: toAuthUser(session.user), sessionId: session.id };
  next();
};

/** Returns the authenticated user; use inside handlers mounted after `requireAuth`. */
export function getAuthUser(req: Parameters<RequestHandler>[0]): AuthUser {
  if (!req.auth) throw HttpError.unauthorized();
  return req.auth.user;
}

/** For /api/admin: a signed-in user whose role is ADMIN. Mount after `requireAuth`. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (getAuthUser(req).role !== "ADMIN") throw HttpError.forbidden("Admins only");
  next();
};
