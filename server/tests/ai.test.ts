import { beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { PLAN_LIMITS } from "../src/lib/plans.js";
import { requireAiProvider } from "../src/modules/ai/provider.js";
import { createNote, makePdf, newUser, waitForIndex, type TestUser } from "./helpers.js";

type Source = { index: number; resourceId: string; title: string; pageNumber: number | null };

describe("AI assistant (mock provider)", () => {
  let u: TestUser;
  let kubeNoteId: string;
  let workCollection: string;

  beforeAll(async () => {
    u = await newUser("ai");
    workCollection = (await u.post("/api/collections", { name: "Work" })).body.collection.id;
    kubeNoteId = (
      await createNote(u, "Kubernetes runbook", "Deploy with helm upgrade. Roll back a failed release with helm rollback api.", {
        collectionId: workCollection,
      })
    ).id;
    await createNote(u, "Banana bread", "Mash ripe bananas, add flour and bake for fifty minutes.");
    await u.upload("/api/documents", makePdf(["Solar panels use photovoltaic cells", "Inverters convert direct current to alternating current"]), "solar.pdf");
    await waitForIndex(u);
  });

  it("reports that AI is configured and shows usage", async () => {
    const res = await u.get("/api/ai/status");
    expect(res.body).toMatchObject({ configured: true, provider: "mock", usage: { used: 0, limit: PLAN_LIMITS.FREE.aiRequestsPerDay } });
    expect(res.body.index.indexed).toBe(res.body.index.total);
  });

  it("answers with sources from the user's knowledge and saves the conversation", async () => {
    const res = await u.post("/api/ai/chat", { message: "How do I roll back a failed helm release?" });
    expect(res.status).toBe(200);
    const [question, answer] = res.body.messages;
    expect(question).toMatchObject({ role: "USER", content: "How do I roll back a failed helm release?" });
    expect(answer.role).toBe("ASSISTANT");
    const sources = answer.sources as Source[];
    expect(sources[0]).toMatchObject({ index: 1, resourceId: kubeNoteId, title: "Kubernetes runbook" });

    const saved = await u.get(`/api/ai/conversations/${res.body.conversation.id}`);
    expect(saved.body.messages).toHaveLength(2);
    expect(res.body.usage.used).toBe(1);
  });

  it("cites the PDF page a passage came from", async () => {
    const res = await u.post("/api/ai/chat", { message: "How do inverters convert direct current to alternating current?" });
    const solar = (res.body.messages[1].sources as Source[]).find((s) => s.title === "solar");
    expect(solar?.pageNumber).toBe(2);
  });

  it("continues a conversation", async () => {
    const first = await u.post("/api/ai/chat", { message: "banana bread baking" });
    const id = first.body.conversation.id;
    const second = await u.post("/api/ai/chat", { message: "how long to bake", conversationId: id });
    expect(second.body.conversation.id).toBe(id);
    expect((await u.get(`/api/ai/conversations/${id}`)).body.messages).toHaveLength(4);
  });

  it("limits retrieval to one collection when asked", async () => {
    const res = await u.post("/api/ai/chat", { message: "bananas flour helm rollback", collectionId: workCollection });
    const titles = (res.body.messages[1].sources as Source[]).map((s) => s.title);
    expect(titles).toContain("Kubernetes runbook");
    expect(titles).not.toContain("Banana bread");
  });

  it("does not charge a request when the provider fails", async () => {
    const before = (await u.get("/api/ai/status")).body.usage.used;
    const spy = vi.spyOn(requireAiProvider(), "generate").mockRejectedValueOnce(new Error("provider down"));
    const res = await u.post("/api/ai/chat", { message: "anything" });
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect((await u.get("/api/ai/status")).body.usage.used).toBe(before);
  });

  it("summarizes a note and keeps the summary", async () => {
    const note = await createNote(u, "Meeting notes", "We agreed to ship the beta in March. Ahmed owns testing. Budget is approved.");
    const res = await u.post(`/api/ai/summaries/${note.id}`);
    expect(res.status).toBe(200);
    expect(res.body.summary).toBeTruthy();
    expect((await u.get(`/api/ai/summaries/${note.id}`)).body.summary).toBe(res.body.summary);
  });

  it("refuses to summarize an item with almost no text", async () => {
    const note = await createNote(u, "Tiny", "hi");
    expect((await u.post(`/api/ai/summaries/${note.id}`)).status).toBe(400);
  });

  it("finds items by meaning, one result per item", async () => {
    const res = await u.get("/api/ai/search?q=photovoltaic+solar+panels");
    expect(res.status).toBe(200);
    const ids = (res.body.results as { resourceId: string }[]).map((r) => r.resourceId);
    expect(ids[0]).toBeDefined();
    expect(new Set(ids).size).toBe(ids.length);
    expect(res.body.results[0].title).toBe("solar");
  });

  it("re-indexes a note after it changes, but not after a favorite toggle", async () => {
    const before = await prisma.resource.findUniqueOrThrow({ where: { id: kubeNoteId } });
    await u.patch(`/api/notes/${kubeNoteId}`, { isFavorite: true });
    await new Promise((r) => setTimeout(r, 500));
    const afterFavorite = await prisma.resource.findUniqueOrThrow({ where: { id: kubeNoteId } });
    expect(afterFavorite.indexedAt?.getTime()).toBe(before.indexedAt?.getTime());

    const edit = await u.patch(`/api/notes/${kubeNoteId}`, { content: "Use argo rollouts for canary deployments." });
    expect(edit.status).toBe(200);
    await vi.waitFor(
      async () => {
        const r = await prisma.resource.findUniqueOrThrow({ where: { id: kubeNoteId } });
        expect(r.indexHash).not.toBe(before.indexHash);
      },
      { timeout: 15_000, interval: 250 },
    );
    const search = await u.get("/api/ai/search?q=argo+rollouts+canary");
    expect(search.body.results[0].resourceId).toBe(kubeNoteId);
  });

  it("validates chat input", async () => {
    expect((await u.post("/api/ai/chat", { message: "" })).status).toBe(400);
    expect((await u.post("/api/ai/chat", { message: "x".repeat(4001) })).status).toBe(400);
    expect((await u.post("/api/ai/chat", { message: "hi", conversationId: "does-not-exist" })).status).toBe(404);
  });

  it("renames and deletes a conversation", async () => {
    const id = (await u.post("/api/ai/chat", { message: "solar" })).body.conversation.id;
    expect((await u.patch(`/api/ai/conversations/${id}`, { title: "Energy" })).body.title).toBe("Energy");
    expect((await u.delete(`/api/ai/conversations/${id}`)).status).toBe(204);
    expect((await u.get(`/api/ai/conversations/${id}`)).status).toBe(404);
  });
});

describe("daily AI limit", () => {
  it("blocks requests past the plan limit, on the server", async () => {
    const u = await newUser("ailimit");
    await createNote(u, "Some knowledge", "Enough text to be retrieved by the assistant.");
    const limit = PLAN_LIMITS.FREE.aiRequestsPerDay;
    await prisma.usageRecord.createMany({
      data: Array.from({ length: limit - 1 }, () => ({ userId: u.user.id, kind: "AI_CHAT" as const, quantity: 1 })),
    });

    expect((await u.post("/api/ai/chat", { message: "last one" })).status).toBe(200);
    const blocked = await u.post("/api/ai/chat", { message: "one too many" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("AI_LIMIT_REACHED");

    const summary = await u.post(`/api/ai/summaries/${(await createNote(u, "Long enough note", "x ".repeat(100))).id}`);
    expect(summary.status).toBe(429);
    expect((await u.get("/api/ai/status")).body.usage.used).toBe(limit);
  });

  it("does not count embeddings or yesterday's requests", async () => {
    const u = await newUser("ailimit2");
    const yesterday = new Date(Date.now() - 36 * 60 * 60 * 1000);
    await prisma.usageRecord.createMany({
      data: [
        ...Array.from({ length: 50 }, () => ({ userId: u.user.id, kind: "AI_CHAT" as const, quantity: 1, createdAt: yesterday })),
        { userId: u.user.id, kind: "EMBEDDING" as const, quantity: 500 },
      ],
    });
    expect((await u.get("/api/ai/status")).body.usage.used).toBe(0);
    expect((await u.post("/api/ai/chat", { message: "hello" })).status).toBe(200);
  });
});
