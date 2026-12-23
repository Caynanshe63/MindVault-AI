import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { storage } from "../../lib/storage.js";
import { clearSessionCookie } from "../../lib/session.js";
import { hashPassword, toAuthUser, verifyPassword } from "../auth/auth.service.js";

export const accountRouter = Router();

accountRouter.use(requireAuth);

/** Password checks here are guessable too: same limit as login. */
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Please try again later." } });
  },
});

const profileSchema = z.object({ name: z.string().trim().min(1, "Name is required").max(80, "Name is too long") });

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(128),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
});

const deleteSchema = z.object({ password: z.string().min(1, "Enter your password to confirm").max(128) });

async function assertPassword(userId: string, password: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw HttpError.badRequest("Password is incorrect", { fieldErrors: { password: ["Password is incorrect"] } });
  }
}

accountRouter.patch("/profile", async (req, res) => {
  const { name } = profileSchema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: getAuthUser(req).id },
    data: { name },
    include: { subscription: true },
  });
  res.json({ user: toAuthUser(user) });
});

/** Changing the password signs out every other device. */
accountRouter.post("/password", passwordLimiter, async (req, res) => {
  const { currentPassword, newPassword } = passwordSchema.parse(req.body);
  const userId = getAuthUser(req).id;

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    throw HttpError.badRequest("Current password is incorrect", {
      fieldErrors: { currentPassword: ["Current password is incorrect"] },
    });
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } }),
    prisma.session.deleteMany({ where: { userId, id: { not: req.auth!.sessionId } } }),
  ]);
  res.status(204).end();
});

accountRouter.get("/sessions", async (req, res) => {
  const sessions = await prisma.session.findMany({
    where: { userId: getAuthUser(req).id, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: "desc" },
  });
  res.json({
    sessions: sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
      current: s.id === req.auth!.sessionId,
    })),
  });
});

accountRouter.post("/sessions/revoke-others", async (req, res) => {
  const { count } = await prisma.session.deleteMany({
    where: { userId: getAuthUser(req).id, id: { not: req.auth!.sessionId } },
  });
  res.json({ revoked: count });
});

accountRouter.delete("/sessions/:id", async (req, res) => {
  const { id } = z.object({ id: z.string().min(1).max(128) }).parse(req.params);
  const { count } = await prisma.session.deleteMany({ where: { id, userId: getAuthUser(req).id } });
  if (count === 0) throw HttpError.notFound("Session not found");
  if (id === req.auth!.sessionId) clearSessionCookie(res);
  res.status(204).end();
});

/**
 * Permanently deletes the account: every owned row cascades from User in the database,
 * then the user's uploaded files are removed from storage.
 */
accountRouter.delete("/", passwordLimiter, async (req, res) => {
  const { password } = deleteSchema.parse(req.body);
  const userId = getAuthUser(req).id;
  await assertPassword(userId, password);

  const files = await prisma.document.findMany({ where: { resource: { userId } }, select: { storageKey: true } });
  await prisma.user.delete({ where: { id: userId } });
  await Promise.allSettled(files.map((f) => storage.delete(f.storageKey)));

  clearSessionCookie(res);
  res.status(204).end();
});
