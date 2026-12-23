import { beforeAll, describe, expect, it } from "vitest";
import { createNote, newUser, type TestUser } from "./helpers.js";

describe("notes", () => {
  let u: TestUser;
  beforeAll(async () => {
    u = await newUser("notes");
  });

  it("creates, reads, updates and deletes a note", async () => {
    const note = await createNote(u, "First note", "Hello world", { category: "Ideas" });
    expect((await u.get(`/api/notes/${note.id}`)).body.note).toMatchObject({ title: "First note", content: "Hello world", category: "Ideas" });

    const updated = await u.patch(`/api/notes/${note.id}`, { title: "Renamed", content: "Changed" });
    expect(updated.status).toBe(200);
    expect(updated.body.note).toMatchObject({ title: "Renamed", content: "Changed" });

    expect((await u.delete(`/api/notes/${note.id}`)).status).toBe(204);
    expect((await u.get(`/api/notes/${note.id}`)).status).toBe(404);
  });

  it("validates input", async () => {
    expect((await u.post("/api/notes", { title: "", content: "" })).status).toBe(400);
    expect((await u.post("/api/notes", { title: "x".repeat(500), content: "" })).status).toBe(400);
  });

  it("archiving unpins and hides the note from the default list", async () => {
    const note = await createNote(u, "Pinned then archived");
    await u.patch(`/api/notes/${note.id}`, { isPinned: true });
    const archived = await u.patch(`/api/notes/${note.id}`, { archived: true });
    expect(archived.body.note.isPinned).toBe(false);
    expect(archived.body.note.archivedAt).not.toBeNull();

    const active = (await u.get("/api/notes")).body.notes as { id: string }[];
    expect(active.map((n) => n.id)).not.toContain(note.id);
  });

  it("searches title and content", async () => {
    await createNote(u, "Gardening", "Tomatoes need full sun");
    const res = await u.get("/api/notes?search=tomatoes");
    expect((res.body.notes as { title: string }[]).map((n) => n.title)).toEqual(["Gardening"]);
  });

  it("replaces the tag set on update and dedupes tag ids", async () => {
    const a = (await u.post("/api/tags", { name: "alpha" })).body.tag.id;
    const b = (await u.post("/api/tags", { name: "beta" })).body.tag.id;
    const note = await createNote(u, "Tagged", "", { tagIds: [a, a] });
    expect((await u.get(`/api/notes/${note.id}`)).body.note.tags.map((t: { id: string }) => t.id)).toEqual([a]);

    const updated = await u.patch(`/api/notes/${note.id}`, { tagIds: [b] });
    expect(updated.body.note.tags.map((t: { id: string }) => t.id)).toEqual([b]);
  });
});

describe("collections and tags", () => {
  let u: TestUser;
  beforeAll(async () => {
    u = await newUser("labels");
  });

  it("refuses duplicate collection names regardless of case", async () => {
    expect((await u.post("/api/collections", { name: "Work" })).status).toBe(201);
    expect((await u.post("/api/collections", { name: "work" })).status).toBe(409);
  });

  it("strips a leading # from tag names and refuses duplicates", async () => {
    const res = await u.post("/api/tags", { name: "#react" });
    expect(res.status).toBe(201);
    expect(res.body.tag.name).toBe("react");
    expect((await u.post("/api/tags", { name: "React" })).status).toBe(409);
  });

  it("deleting a collection keeps its notes", async () => {
    const col = (await u.post("/api/collections", { name: "Temporary" })).body.collection.id;
    const note = await createNote(u, "In temp", "", { collectionId: col });
    expect((await u.delete(`/api/collections/${col}`)).status).toBe(204);
    const after = await u.get(`/api/notes/${note.id}`);
    expect(after.status).toBe(200);
    expect(after.body.note.collection).toBeNull();
  });
});

describe("bookmarks", () => {
  let u: TestUser;
  beforeAll(async () => {
    u = await newUser("bookmarks");
  });

  it("adds https:// when missing and uses the domain as the default title", async () => {
    const res = await u.post("/api/bookmarks", { url: "www.example.com/docs" });
    expect(res.status).toBe(201);
    expect(res.body.bookmark).toMatchObject({ url: "https://www.example.com/docs", domain: "example.com", title: "example.com" });
  });

  it.each(["javascript:alert(1)", "ftp://example.com/file", "not a url", "data:text/html,hi"])("rejects %s", async (url) => {
    expect((await u.post("/api/bookmarks", { url })).status).toBe(400);
  });
});

describe("library and dashboard", () => {
  it("lists every kind of item with counts", async () => {
    const u = await newUser("library");
    await createNote(u, "Lib note");
    await u.post("/api/bookmarks", { url: "https://example.org" });
    const res = await u.get("/api/library");
    expect(res.status).toBe(200);
    expect(res.body.counts).toMatchObject({ all: 2, note: 1, bookmark: 1, document: 0 });

    const dash = await u.get("/api/dashboard");
    expect(dash.body.counts).toMatchObject({ notes: 1, bookmarks: 1, documents: 0 });
  });
});
