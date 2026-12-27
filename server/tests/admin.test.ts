import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { PASSWORD, client, createNote, newUser, type TestUser } from "./helpers.js";

async function newAdmin(label = "admin") {
  const u = await newUser(label);
  await prisma.user.update({ where: { id: u.user.id }, data: { role: "ADMIN" } });
  return u;
}

async function login(email: string) {
  const c = client();
  const res = await c.post("/api/auth/login", { email, password: PASSWORD });
  return { c, res };
}

describe("admin access", () => {
  it("is refused to signed-out and regular users", async () => {
    expect((await client().get("/api/admin/stats")).status).toBe(401);
    const u = await newUser("adm-regular");
    expect((await u.get("/api/admin/stats")).status).toBe(403);
    expect((await u.get("/api/admin/users")).status).toBe(403);
    expect(u.user).toMatchObject({ role: "USER" });
  });

  it("lets an admin see stats and search users", async () => {
    const admin = await newAdmin("adm-boss");
    const target = await newUser("adm-findme");
    await createNote(target, "Private diary", "secret content");

    const stats = await admin.get("/api/admin/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.users.total).toBeGreaterThanOrEqual(2);
    expect((await admin.get("/api/auth/me")).body.user.role).toBe("ADMIN");

    const list = await admin.get(`/api/admin/users?q=${encodeURIComponent(target.email)}`);
    expect(list.status).toBe(200);
    expect(list.body.users).toHaveLength(1);
    expect(list.body.users[0]).toMatchObject({ email: target.email, items: 1, role: "USER", plan: "FREE", disabledAt: null });

    const detail = await admin.get(`/api/admin/users/${target.user.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.user.counts.notes).toBe(1);
    // Admins see counts and action kinds, never content or titles.
    expect(JSON.stringify(detail.body)).not.toContain("Private diary");
    expect(JSON.stringify(detail.body)).not.toContain("secret content");
  });
});

describe("managing users", () => {
  let admin: TestUser;
  let target: TestUser;

  it("disabling signs the user out and blocks login; enabling restores it", async () => {
    admin = await newAdmin("adm-mgr");
    target = await newUser("adm-victim");
    expect((await target.get("/api/auth/me")).status).toBe(200);

    const off = await admin.patch(`/api/admin/users/${target.user.id}`, { disabled: true });
    expect(off.status).toBe(200);
    expect(off.body.user.disabledAt).not.toBeNull();

    expect((await target.get("/api/auth/me")).status).toBe(401);
    expect((await login(target.email)).res.status).toBe(403);
    // A wrong password still says "invalid", so disabled accounts are not revealed.
    expect((await client().post("/api/auth/login", { email: target.email, password: "wrong-password-123" })).status).toBe(401);

    const on = await admin.patch(`/api/admin/users/${target.user.id}`, { disabled: false });
    expect(on.body.user.disabledAt).toBeNull();
    expect((await login(target.email)).res.status).toBe(200);
  });

  it("changes the plan, which raises the user's limits", async () => {
    const res = await admin.patch(`/api/admin/users/${target.user.id}`, { plan: "PRO" });
    expect(res.body.user.plan).toBe("PRO");
    const { c } = await login(target.email);
    expect((await c.get("/api/auth/me")).body.user.plan).toBe("PRO");
  });

  it("guards the admin's own account and the last admin", async () => {
    expect((await admin.patch(`/api/admin/users/${admin.user.id}`, { disabled: true })).status).toBe(400);
    expect((await admin.patch(`/api/admin/users/${admin.user.id}`, { role: "USER" })).status).toBe(400);
    expect((await admin.delete(`/api/admin/users/${admin.user.id}`)).status).toBe(400);
    expect((await admin.patch(`/api/admin/users/${target.user.id}`, {})).status).toBe(400);
    expect((await admin.patch("/api/admin/users/does-not-exist", { plan: "PRO" })).status).toBe(404);

    // Promote, then demote, a second admin: allowed while another admin remains.
    expect((await admin.patch(`/api/admin/users/${target.user.id}`, { role: "ADMIN" })).body.user.role).toBe("ADMIN");
    expect((await admin.patch(`/api/admin/users/${target.user.id}`, { role: "USER" })).body.user.role).toBe("USER");
  });

  it("deletes an account and everything in it", async () => {
    const doomed = await newUser("adm-doomed");
    await createNote(doomed, "Gone soon", "bye");
    expect((await admin.delete(`/api/admin/users/${doomed.user.id}`)).status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id: doomed.user.id } })).toBeNull();
    expect(await prisma.resource.count({ where: { userId: doomed.user.id } })).toBe(0);
    expect((await doomed.get("/api/auth/me")).status).toBe(401);
  });

  it("a regular user cannot use the admin endpoints on anyone", async () => {
    // The original session ended when the account was disabled, so sign in again.
    const { c } = await login(target.email);
    expect((await c.patch(`/api/admin/users/${admin.user.id}`, { disabled: true })).status).toBe(403);
    expect((await c.delete(`/api/admin/users/${admin.user.id}`)).status).toBe(403);
  });
});
