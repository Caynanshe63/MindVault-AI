import { describe, expect, it } from "vitest";
import handler, { config } from "../netlify/functions/api.mjs";
import { prisma } from "../src/lib/prisma.js";
import { PASSWORD, uniqueEmail } from "./helpers.js";

const SITE = "https://mindvault-test.netlify.app";

/** Calls the Netlify Function the way the platform does, collecting what it hands to waitUntil. */
async function call(path: string, init: RequestInit & { cookie?: string } = {}) {
  const waited: Promise<unknown>[] = [];
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("cookie", init.cookie);
  if (init.body !== undefined) headers.set("content-type", "application/json");
  const res = await handler(new Request(SITE + path, { ...init, headers }), {
    ip: "203.0.113.7",
    waitUntil: (p) => void waited.push(p),
  });
  return { res, waited };
}

describe("Netlify Function adapter", () => {
  it("serves the API at /api/*", async () => {
    expect(config.path).toBe("/api/*");
    const { res } = await call("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok" });
    expect(res.headers.get("x-content-type-options")).toBe("nosniff"); // helmet still runs
    expect(res.headers.has("transfer-encoding")).toBe(false);

    const missing = await call("/api/nope?x=1");
    expect(missing.res.status).toBe(404);
  });

  it("keeps same-origin cookies working and still rejects cross-origin writes", async () => {
    const email = uniqueEmail("netlify");
    const register = await call("/api/auth/register", {
      method: "POST",
      headers: { origin: SITE },
      body: JSON.stringify({ name: "Netlify", email, password: PASSWORD }),
    });
    expect(register.res.status).toBe(201);
    const cookie = register.res.headers.get("set-cookie")!.split(";")[0]!;
    expect(cookie).toMatch(/^mv_session=/);

    const me = await call("/api/auth/me", { cookie });
    expect(me.res.status).toBe(200);
    expect(((await me.res.json()) as { user: { email: string } }).user.email).toBe(email);

    const forged = await call("/api/notes", {
      method: "POST",
      cookie,
      headers: { origin: "https://evil.example" },
      body: JSON.stringify({ title: "x", content: "", tagIds: [] }),
    });
    expect(forged.res.status).toBe(403);
  });

  it("hands background indexing to waitUntil so it finishes after the response", async () => {
    const email = uniqueEmail("netlify-idx");
    const register = await call("/api/auth/register", {
      method: "POST",
      headers: { origin: SITE },
      body: JSON.stringify({ name: "Idx", email, password: PASSWORD }),
    });
    const cookie = register.res.headers.get("set-cookie")!.split(";")[0]!;

    const created = await call("/api/notes", {
      method: "POST",
      cookie,
      headers: { origin: SITE },
      body: JSON.stringify({ title: "Rollback steps", content: "helm rollback api 1", tagIds: [] }),
    });
    expect(created.res.status).toBe(201);
    const { note } = (await created.res.json()) as { note: { id: string } };
    expect(created.waited).toHaveLength(1);

    await Promise.all(created.waited);
    const resource = await prisma.resource.findUniqueOrThrow({ where: { id: note.id } });
    expect(resource.indexHash).not.toBeNull();
  });
});
