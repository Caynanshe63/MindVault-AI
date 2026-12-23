import { existsSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { makePdf, newUser, type TestUser } from "./helpers.js";

describe("documents", () => {
  let u: TestUser;
  beforeAll(async () => {
    u = await newUser("docs");
  });

  it("extracts text from a multi-page PDF and finds it by search", async () => {
    const res = await u.upload("/api/documents", makePdf(["Photosynthesis basics", "Chlorophyll absorbs light"]), "biology.pdf");
    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({ title: "biology", status: "READY", pageCount: 2 });

    const found = await u.get("/api/documents?search=chlorophyll");
    expect(found.body.documents.map((d: { id: string }) => d.id)).toContain(res.body.document.id);
  });

  it("downloads exactly the bytes that were uploaded", async () => {
    const content = "# Notes\n\nSome **markdown** with ünïcödé.\n";
    const up = await u.upload("/api/documents", content, "notes.md");
    expect(up.status).toBe(201);
    const down = await u.agent.get(`/api/documents/${up.body.document.id}/download`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(down.status).toBe(200);
    expect(down.headers["content-disposition"]).toMatch(/^attachment/);
    expect((down.body as Buffer).toString("utf8")).toBe(content);
  });

  it("checks the file's bytes, not its name", async () => {
    const fakePdf = await u.upload("/api/documents", "just text pretending", "fake.pdf");
    expect(fakePdf.status).toBe(400);
    const binaryTxt = await u.upload("/api/documents", Buffer.from([0x48, 0x00, 0x49, 0xff]), "binary.txt");
    expect(binaryTxt.status).toBe(400);
    const exe = await u.upload("/api/documents", "MZ...", "virus.exe");
    expect(exe.status).toBe(400);
  });

  it("rejects an empty file and a request with no file", async () => {
    expect((await u.upload("/api/documents", "", "empty.txt")).status).toBe(400);
    expect((await u.post("/api/documents")).status).toBe(400);
  });

  it("enforces the storage limit", async () => {
    const small = await newUser("storagecap");
    // Pretend 99.99 MB is already used, then upload more than the remaining space.
    const pdf = makePdf(["x"]);
    const first = await small.upload("/api/documents", pdf, "a.pdf");
    await prisma.document.update({ where: { resourceId: first.body.document.id }, data: { sizeBytes: 100 * 1024 * 1024 - 10 } });
    const res = await small.upload("/api/documents", pdf, "b.pdf");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("STORAGE_LIMIT");
  });

  it("deleting a document removes its file from storage", async () => {
    const up = await u.upload("/api/documents", "delete me", "gone.txt");
    const row = await prisma.document.findUniqueOrThrow({ where: { resourceId: up.body.document.id } });
    const file = path.resolve(process.env.STORAGE_DIR!, row.storageKey);
    expect(existsSync(file)).toBe(true);

    expect((await u.delete(`/api/documents/${up.body.document.id}`)).status).toBe(204);
    expect(existsSync(file)).toBe(false);
  });
});
