import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import { authenticateUser, registerUser } from "./auth.service.js";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  setSessionCookie,
} from "../../lib/session.js";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";

export const authRouter = Router();

/** Slows down password guessing and mass sign-ups: 10 attempts per 15 minutes per IP. */
const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Please try again in a few minutes." },
    });
  },
});

authRouter.post("/register", credentialsLimiter, async (req, res) => {
  const input = registerSchema.parse(req.body);
  const user = await registerUser(input);

  const { token, expiresAt } = await createSession(user.id, req);
  setSessionCookie(res, token, expiresAt);
  res.status(201).json({ user });
});

authRouter.post("/login", credentialsLimiter, async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await authenticateUser(input);

  const { token, expiresAt } = await createSession(user.id, req);
  setSessionCookie(res, token, expiresAt);
  res.json({ user });
});

authRouter.post("/logout", async (req, res) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token === "string" && token) await deleteSessionByToken(token);
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: getAuthUser(req) });
});
