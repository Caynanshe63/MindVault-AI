import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { testOutbox } from "../src/lib/mailer.js";
import { settleBackgroundWork } from "../src/lib/background.js";
import { PASSWORD, client, newUser, uniqueEmail } from "./helpers.js";

const NEW_PASSWORD = "Brand-New-Secret-42";
const GENERIC = "If an account exists for that email, a reset link is on its way.";

/** Requests a reset and returns the token from the email (if one was sent). */
async function forgot(email: string) {
  const res = await client().post("/api/auth/forgot-password", { email });
  await settleBackgroundWork();
  const mail = testOutbox.findLast((m) => m.to === email.toLowerCase());
  const token = mail?.text.match(/reset-password\?token=([\w-]+)/)?.[1];
  return { res, mail, token };
}

beforeEach(() => {
  testOutbox.length = 0;
});

describe("password reset", () => {
  it("answers the same for unknown emails and sends nothing", async () => {
    const { res, mail } = await forgot(uniqueEmail("nobody"));
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(GENERIC);
    expect(mail).toBeUndefined();
  });

  it("emails a one-time link that sets a new password and signs out everywhere", async () => {
    const u = await newUser("reset-me");
    const { res, mail, token } = await forgot(u.email.toUpperCase()); // emails are case-insensitive
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(GENERIC);
    expect(mail?.subject).toMatch(/reset/i);
    expect(mail?.html).toContain("/reset-password?token=");
    expect(token).toBeTruthy();

    const stored = await prisma.verificationToken.findFirstOrThrow({ where: { userId: u.user.id, purpose: "PASSWORD_RESET" } });
    expect(stored.tokenHash).not.toBe(token); // only the hash is kept

    expect((await client().post("/api/auth/reset-password", { token, password: "short" })).status).toBe(400);

    const reset = await client().post("/api/auth/reset-password", { token, password: NEW_PASSWORD });
    expect(reset.status).toBe(200);

    expect((await u.get("/api/auth/me")).status).toBe(401); // old session ended
    expect((await client().post("/api/auth/login", { email: u.email, password: PASSWORD })).status).toBe(401);
    expect((await client().post("/api/auth/login", { email: u.email, password: NEW_PASSWORD })).status).toBe(200);

    const again = await client().post("/api/auth/reset-password", { token, password: "Another-Secret-77" });
    expect(again.status).toBe(400);
    expect(again.body.error.message).toMatch(/invalid or has expired/);
  });

  it("replaces older links with a newer one, and expired links stop working", async () => {
    const u = await newUser("reset-twice");
    const first = await forgot(u.email);
    const second = await forgot(u.email);
    expect(first.token).not.toBe(second.token);

    expect((await client().post("/api/auth/reset-password", { token: first.token, password: NEW_PASSWORD })).status).toBe(400);

    await prisma.verificationToken.updateMany({ where: { userId: u.user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await client().post("/api/auth/reset-password", { token: second.token, password: NEW_PASSWORD })).status).toBe(400);
    expect((await client().post("/api/auth/login", { email: u.email, password: PASSWORD })).status).toBe(200);
  });

  it("sends nothing to disabled accounts, and rate-limits requests", async () => {
    const u = await newUser("reset-disabled");
    await prisma.user.update({ where: { id: u.user.id }, data: { disabledAt: new Date() } });
    const { res, mail } = await forgot(u.email);
    expect(res.status).toBe(200);
    expect(mail).toBeUndefined();

    // Five requests per window per IP, counted above; the sixth is refused.
    expect((await client().post("/api/auth/forgot-password", { email: u.email })).status).toBe(429);
  });
});
