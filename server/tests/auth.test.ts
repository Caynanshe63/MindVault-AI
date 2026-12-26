import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../src/lib/prisma.js";
import { app, client, newUser, ORIGIN, PASSWORD, uniqueEmail } from "./helpers.js";

const sessionCookie = (res: request.Response) =>
  ([] as string[]).concat(res.headers["set-cookie"] ?? []).find((c) => c.startsWith("mv_session="));

describe("registration and login", () => {
  it("registers, keeps the session, and logs out", async () => {
    const c = client();
    const email = uniqueEmail("reg");
    const reg = await c.post("/api/auth/register", { name: "Reg", email, password: PASSWORD });
    expect(reg.status).toBe(201);
    expect(reg.body.user).toMatchObject({ email, name: "Reg", plan: "FREE" });
    expect(reg.body.user).not.toHaveProperty("passwordHash");

    expect((await c.get("/api/auth/me")).status).toBe(200);
    expect((await c.post("/api/auth/logout")).status).toBe(204);
    expect((await c.get("/api/auth/me")).status).toBe(401);

    const login = await c.post("/api/auth/login", { email: email.toUpperCase(), password: PASSWORD });
    expect(login.status).toBe(200);
    expect((await c.get("/api/auth/me")).body.user.email).toBe(email);
  });

  it("rejects a duplicate email with 409", async () => {
    const u = await newUser("dup");
    const res = await client().post("/api/auth/register", { name: "Dup", email: u.email, password: PASSWORD });
    expect(res.status).toBe(409);
  });

  it("rejects invalid input with field errors", async () => {
    const res = await client().post("/api/auth/register", { name: "", email: "not-an-email", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(res.body.error.details.fieldErrors)).toEqual(expect.arrayContaining(["email", "password"]));
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const u = await newUser("wrongpw");
    const wrong = await client().post("/api/auth/login", { email: u.email, password: "Wrong-Password-1" });
    const unknown = await client().post("/api/auth/login", { email: uniqueEmail("ghost"), password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body); // no hint about which emails exist
  });
});

describe("sessions and passwords at rest", () => {
  it("sets an httpOnly SameSite=Lax cookie and stores only the token's hash", async () => {
    const email = uniqueEmail("cookie");
    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", ORIGIN)
      .send({ name: "Cookie", email, password: PASSWORD });
    const cookie = sessionCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const token = decodeURIComponent(cookie!.split(";")[0]!.split("=")[1]!);
    const hashed = createHash("sha256").update(token).digest("hex");
    expect(await prisma.session.count({ where: { id: token } })).toBe(0);
    expect(await prisma.session.count({ where: { id: hashed } })).toBe(1);
  });

  it("hashes passwords with argon2id", async () => {
    const u = await newUser("argon");
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.user.id } });
    expect(row.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(row.passwordHash).not.toContain(PASSWORD);
  });

  it("rejects a forged session cookie", async () => {
    const res = await request(app).get("/api/notes").set("Cookie", "mv_session=forged-token-value");
    expect(res.status).toBe(401);
  });

  it("rejects an expired session", async () => {
    const u = await newUser("expired");
    await prisma.session.updateMany({ where: { userId: u.user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await u.get("/api/auth/me")).status).toBe(401);
  });

  it("changing the password signs out other devices", async () => {
    const u = await newUser("pwchange");
    const laptop = client();
    await laptop.post("/api/auth/login", { email: u.email, password: PASSWORD });
    expect((await laptop.get("/api/auth/me")).status).toBe(200);

    const change = await u.post("/api/account/password", { currentPassword: PASSWORD, newPassword: "Brand-New-Password-7" });
    expect(change.status).toBe(204);
    expect((await laptop.get("/api/auth/me")).status).toBe(401);
    expect((await u.get("/api/auth/me")).status).toBe(200);
  });
});

describe("request protection", () => {
  it.each(["/api/notes", "/api/documents", "/api/library", "/api/dashboard", "/api/ai/conversations", "/api/account/sessions"])(
    "%s requires a session",
    async (url) => {
      expect((await request(app).get(url)).status).toBe(401);
    },
  );

  it("rejects state-changing requests from another origin", async () => {
    const u = await newUser("csrf");
    const res = await u.agent.post("/api/notes").set("Origin", "https://evil.example.com").send({ title: "x", content: "" });
    expect(res.status).toBe(403);
  });

  it("accepts requests from the app's own host (production serves the frontend itself)", async () => {
    const u = await newUser("samehost");
    const ok = await u.agent
      .post("/api/notes")
      .set("Host", "mindvault.example.app")
      .set("Origin", "https://mindvault.example.app")
      .send({ title: "same host", content: "", tagIds: [] });
    expect(ok.status).toBe(201);

    const evil = await u.agent
      .post("/api/notes")
      .set("Host", "mindvault.example.app")
      .set("Origin", "https://mindvault.example.app.evil.com")
      .send({ title: "x", content: "", tagIds: [] });
    expect(evil.status).toBe(403);
  });

  it("returns 404 JSON for unknown routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
