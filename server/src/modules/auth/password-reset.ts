import { createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { escapeHtml, sendMail } from "../../lib/mailer.js";
import { hashPassword } from "./auth.service.js";

/** Reset links work for one hour, once. */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

const INVALID_LINK = "This reset link is invalid or has expired. Request a new one.";

/**
 * Emails a one-time reset link if the address belongs to an active account. Unknown or
 * disabled addresses get no email and no error, so the endpoint never reveals who has an
 * account. Only the token's hash is stored; a newer request replaces older links.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, disabledAt: true } });
  if (!user || user.disabledAt) return;

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { userId: user.id, purpose: "PASSWORD_RESET" } }),
    prisma.verificationToken.create({
      data: { userId: user.id, purpose: "PASSWORD_RESET", tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    }),
  ]);

  const link = `${env.CLIENT_URL.replace(/\/$/, "")}/reset-password?token=${token}`;
  const greeting = user.name ? `Hi ${user.name},` : "Hi,";
  await sendMail({
    to: user.email,
    subject: "Reset your MindVault AI password",
    text: [
      greeting,
      "",
      "Someone asked to reset the password for your MindVault AI account.",
      "Open this link to choose a new password. It works once, for one hour:",
      "",
      link,
      "",
      "If this wasn't you, ignore this email: your password stays the same.",
    ].join("\n"),
    html: `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;margin:auto;color:#0f172a">
  <h2 style="margin:0 0 16px">Reset your password</h2>
  <p>${escapeHtml(greeting)}</p>
  <p>Someone asked to reset the password for your MindVault AI account. The link works once, for one hour.</p>
  <p style="margin:28px 0"><a href="${escapeHtml(link)}" style="background:#7c3aed;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600">Choose a new password</a></p>
  <p style="font-size:13px;color:#475569">Or paste this link into your browser:<br><span style="word-break:break-all">${escapeHtml(link)}</span></p>
  <p style="font-size:13px;color:#475569">If this wasn't you, ignore this email: your password stays the same.</p>
</div>`,
  });
}

/** Sets a new password from a valid link, then signs the account out everywhere. */
export async function resetPassword(token: string, password: string): Promise<void> {
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash: sha256(token) },
    select: { id: true, userId: true, purpose: true, usedAt: true, expiresAt: true, user: { select: { disabledAt: true } } },
  });
  if (!record || record.purpose !== "PASSWORD_RESET" || record.usedAt || record.expiresAt <= new Date() || record.user.disabledAt) {
    throw HttpError.badRequest(INVALID_LINK);
  }

  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    // Claim the token atomically, so two simultaneous submissions cannot both succeed.
    const claimed = await tx.verificationToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw HttpError.badRequest(INVALID_LINK);
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: record.userId } });
    await tx.verificationToken.deleteMany({ where: { userId: record.userId, purpose: "PASSWORD_RESET", id: { not: record.id } } });
  });
}
