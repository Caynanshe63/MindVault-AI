import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { prisma } from "./prisma.js";
import { isProduction } from "../config/env.js";

export const SESSION_COOKIE = "mv_session";

const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 30 * DAY_MS;
/** Extend a session when less than this much lifetime remains (sliding expiration). */
const RENEW_THRESHOLD_MS = 15 * DAY_MS;
/** Avoid a DB write on every request: only bump lastUsedAt this often. */
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

/** Session ids are the SHA-256 of the cookie token, so a leaked DB row cannot be replayed. */
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, req: Request) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      id: hashToken(token),
      userId,
      expiresAt,
      userAgent: req.get("user-agent")?.slice(0, 255) ?? null,
      ipAddress: req.ip ?? null,
    },
  });

  return { token, expiresAt };
}

export async function validateSessionToken(token: string) {
  const id = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { id },
    include: { user: { include: { subscription: true } } },
  });
  if (!session) return null;

  const now = Date.now();
  // A disabled account loses every session at once.
  if (session.expiresAt.getTime() <= now || session.user.disabledAt) {
    await prisma.session.delete({ where: { id } }).catch(() => {});
    return null;
  }

  const needsRenewal = session.expiresAt.getTime() - now < RENEW_THRESHOLD_MS;
  const needsTouch = now - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS;
  if (needsRenewal || needsTouch) {
    const data: { lastUsedAt: Date; expiresAt?: Date } = { lastUsedAt: new Date(now) };
    if (needsRenewal) data.expiresAt = new Date(now + SESSION_TTL_MS);
    await prisma.session.update({ where: { id }, data });
    if (data.expiresAt) session.expiresAt = data.expiresAt;
  }

  return session;
}

export async function deleteSessionByToken(token: string) {
  await prisma.session.deleteMany({ where: { id: hashToken(token) } });
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}
