import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { createNote, makePdf, newUser, waitForIndex, type TestUser } from "./helpers.js";

/**
 * PRD 12: "User A cannot access User B's data." Alice owns one of everything;
 * Bob tries to read, change, delete, link and search it, and must always miss.
 */
describe("cross-user isolation", () => {
  let alice: TestUser;
  let bob: TestUser;
  const ids = {} as {
    note: string;
    collection: string;
    tag: string;
    bookmark: string;
    document: string;
    conversation: string;
    session: string;
  };
  const SECRET = "zanzibarquokka"; // a word only Alice's data contains

  beforeAll(async () => {
    alice = await newUser("alice");
    bob = await newUser("bob");

    ids.collection = (await alice.post("/api/collections", { name: "Alice private" })).body.collection.id;
    ids.tag = (await alice.post("/api/tags", { name: "alice-only" })).body.tag.id;
    ids.note = (
      await createNote(alice, `Secret ${SECRET} plan`, `The ${SECRET} launch code is 4242.`, {
        collectionId: ids.collection,
        tagIds: [ids.tag],
      })
    ).id;
    ids.bookmark = (await alice.post("/api/bookmarks", { url: "https://alice.example.com", title: `${SECRET} link` })).body.bookmark.id;
    ids.document = (await alice.upload("/api/documents", makePdf([`${SECRET} report page one`]), "secret.pdf")).body.document.id;
    await waitForIndex(alice);
    ids.conversation = (await alice.post("/api/ai/chat", { message: `What is the ${SECRET} launch code?` })).body.conversation.id;
    ids.session = (await alice.get("/api/account/sessions")).body.sessions[0].id;

    // Bob has his own data too, so "empty list" can't pass by accident.
    await createNote(bob, "Bob grocery list", "milk eggs bread");
    await waitForIndex(bob);
  });

  it("set up Alice's data correctly", () => {
    for (const [name, id] of Object.entries(ids)) expect(id, name).toBeTypeOf("string");
  });

  describe("Bob cannot read Alice's items", () => {
    it.each([
      ["note", () => `/api/notes/${ids.note}`],
      ["document", () => `/api/documents/${ids.document}`],
      ["document file", () => `/api/documents/${ids.document}/download`],
      ["conversation", () => `/api/ai/conversations/${ids.conversation}`],
      ["summary", () => `/api/ai/summaries/${ids.note}`],
    ])("%s → 404", async (_name, url) => {
      const res = await bob.get(url());
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.body)).not.toContain(SECRET);
    });
  });

  describe("Bob cannot change Alice's items", () => {
    it.each([
      ["note", () => `/api/notes/${ids.note}`, { title: "hacked" }],
      ["collection", () => `/api/collections/${ids.collection}`, { name: "hacked" }],
      ["tag", () => `/api/tags/${ids.tag}`, { name: "hacked" }],
      ["bookmark", () => `/api/bookmarks/${ids.bookmark}`, { title: "hacked" }],
      ["document", () => `/api/documents/${ids.document}`, { title: "hacked" }],
      ["conversation", () => `/api/ai/conversations/${ids.conversation}`, { title: "hacked" }],
    ])("PATCH %s → 404", async (_name, url, body) => {
      expect((await bob.patch(url(), body)).status).toBe(404);
    });
  });

  describe("Bob cannot delete Alice's items", () => {
    it.each([
      ["note", () => `/api/notes/${ids.note}`],
      ["collection", () => `/api/collections/${ids.collection}`],
      ["tag", () => `/api/tags/${ids.tag}`],
      ["bookmark", () => `/api/bookmarks/${ids.bookmark}`],
      ["document", () => `/api/documents/${ids.document}`],
      ["conversation", () => `/api/ai/conversations/${ids.conversation}`],
      ["session", () => `/api/account/sessions/${ids.session}`],
    ])("DELETE %s → 404", async (_name, url) => {
      expect((await bob.delete(url())).status).toBe(404);
    });
  });

  it("Bob cannot attach Alice's collection or tag to his own note", async () => {
    expect((await bob.post("/api/notes", { title: "x", content: "", collectionId: ids.collection, tagIds: [] })).status).toBe(400);
    expect((await bob.post("/api/notes", { title: "x", content: "", tagIds: [ids.tag] })).status).toBe(400);
    expect((await bob.post("/api/ai/chat", { message: "x", collectionId: ids.collection })).status).toBe(400);
  });

  it("Bob cannot continue Alice's conversation or summarize her note", async () => {
    expect((await bob.post("/api/ai/chat", { message: "continue", conversationId: ids.conversation })).status).toBe(404);
    expect((await bob.post(`/api/ai/summaries/${ids.note}`)).status).toBe(404);
  });

  it("none of Alice's items appear in Bob's lists or keyword search", async () => {
    const lists = await Promise.all([
      bob.get("/api/notes"),
      bob.get("/api/bookmarks"),
      bob.get("/api/documents"),
      bob.get("/api/collections"),
      bob.get("/api/tags"),
      bob.get("/api/library"),
      bob.get(`/api/library?search=${SECRET}`),
      bob.get("/api/dashboard"),
      bob.get("/api/activity"),
      bob.get("/api/ai/conversations"),
    ]);
    for (const res of lists) {
      expect(res.status).toBe(200);
      const body = JSON.stringify(res.body);
      expect(body).not.toContain(SECRET);
      for (const id of Object.values(ids)) expect(body).not.toContain(id);
    }
  });

  it("AI search and chat never surface Alice's content to Bob", async () => {
    const search = await bob.get(`/api/ai/search?q=${SECRET}+launch+code`);
    expect(search.status).toBe(200);
    expect(JSON.stringify(search.body)).not.toContain(SECRET);

    const chat = await bob.post("/api/ai/chat", { message: `What is the ${SECRET} launch code?` });
    expect(chat.status).toBe(200);
    const sources = chat.body.messages[1].sources as { resourceId: string }[];
    expect(sources.map((s) => s.resourceId)).not.toContain(ids.note);
    expect(JSON.stringify(chat.body)).not.toContain("4242");
  });

  it("Alice's data is untouched after all of Bob's attempts", async () => {
    const note = await alice.get(`/api/notes/${ids.note}`);
    expect(note.status).toBe(200);
    expect(note.body.note.title).toBe(`Secret ${SECRET} plan`);
    expect(note.body.note.collection.id).toBe(ids.collection);
    expect((await alice.get(`/api/documents/${ids.document}/download`)).status).toBe(200);
    expect((await alice.get(`/api/ai/conversations/${ids.conversation}`)).status).toBe(200);
    expect(await prisma.session.count({ where: { id: ids.session } })).toBe(1);
  });
});
