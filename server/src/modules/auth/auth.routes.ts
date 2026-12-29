import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "./auth.schemas.js";
import { requestPasswordReset, resetPassword } from "./password-reset.js";
import { isMailConfigured } from "../../lib/mailer.js";
import { runInBackground } from "../../lib/background.js";
import { HttpError } from "../../lib/http-error.js";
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

/** Reset emails: 5 requests per 15 minutes per IP, successful or not, so nobody can flood an inbox. */
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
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

/**
 * Always answers the same way whether or not the email has an account. The email is sent
 * after the response, so timing does not give that away either.
 */
authRouter.post("/forgot-password", resetLimiter, async (req, res) => {
  if (!isMailConfigured()) {
    throw new HttpError(503, "EMAIL_NOT_CONFIGURED", "Password reset by email is not set up yet. Contact support.");
  }
  const { email } = forgotPasswordSchema.parse(req.body);
  runInBackground(
    requestPasswordReset(email).catch((err: unknown) => {
      console.error("Password reset email failed:", err instanceof Error ? err.message : err);
    }),
  );
  res.json({ message: "If an account exists for that email, a reset link is on its way." });
});

authRouter.post("/reset-password", credentialsLimiter, async (req, res) => {
  const { token, password } = resetPasswordSchema.parse(req.body);
  await resetPassword(token, password);
  clearSessionCookie(res);
  res.json({ message: "Your password has been changed. Log in with the new password." });
});
