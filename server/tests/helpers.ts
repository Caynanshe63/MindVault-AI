import { randomBytes } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

export const app = createApp();
export const ORIGIN = "http://localhost:5173";
export const PASSWORD = "Correct-Horse-Battery-9";
export const TEST_DOMAIN = "@test.mindvault.local";

export function uniqueEmail(label: string) {
  return `${label}-${randomBytes(5).toString("hex")}${TEST_DOMAIN}`;
}

/** A cookie-keeping client that sends the Origin header the CSRF check expects. */
export function client() {
  const agent = request.agent(app);
  return {
    agent,
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => agent.post(url).set("Origin", ORIGIN).send(body),
    patch: (url: string, body: object) => agent.patch(url).set("Origin", ORIGIN).send(body),
    delete: (url: string, body?: object) => agent.delete(url).set("Origin", ORIGIN).send(body),
    upload: (url: string, content: Buffer | string, filename: string, fields: Record<string, string> = {}) => {
      let req = agent.post(url).set("Origin", ORIGIN);
      for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
      return req.attach("file", Buffer.from(content), filename);
    },
  };
}

export type TestUser = ReturnType<typeof client> & { user: { id: string; email: string; name: string }; email: string };

/** Registers a fresh user and returns a client already signed in as them. */
export async function newUser(label = "user"): Promise<TestUser> {
  const c = client();
  const email = uniqueEmail(label);
  const res = await c.post("/api/auth/register", { name: label, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(`Registering ${label} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...c, user: res.body.user, email };
}

export async function createNote(u: TestUser, title: string, content = "", extra: object = {}) {
  const res = await u.post("/api/notes", { title, content, tagIds: [], ...extra });
  if (res.status !== 201) throw new Error(`Creating note failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.note as { id: string; title: string; isPinned: boolean; archivedAt: string | null };
}

/** Indexing runs in the background after a write; wait until the user's items are embedded. */
export async function waitForIndex(u: TestUser, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const pending = await prisma.resource.count({ where: { userId: u.user.id, indexHash: null } });
    if (pending === 0) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("Timed out waiting for indexing");
}

/** A minimal valid PDF with one line of text per page. */
export function makePdf(pages: string[]): Buffer {
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  ];
  const fontId = 3 + pages.length * 2;
  pages.forEach((text, i) => {
    const stream = `BT /F1 12 Tf 50 700 Td (${text}) Tj ET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}
