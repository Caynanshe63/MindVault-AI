import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { addDays, computeStreaks, safeTimeZone } from "../src/modules/insights/insights.service.js";
import { createNote, newUser } from "./helpers.js";

const DAY = 86_400_000;

describe("streaks", () => {
  const today = "2026-12-27";
  const days = (...offsets: number[]) => new Set(offsets.map((o) => addDays(today, -o)));

  it("counts consecutive days ending today", () => {
    expect(computeStreaks(days(0, 1, 2, 5), today)).toEqual({ current: 3, longest: 3, activeToday: true });
  });

  it("keeps yesterday's streak alive until today is over", () => {
    expect(computeStreaks(days(1, 2), today)).toMatchObject({ current: 2, activeToday: false });
  });

  it("is broken by a missed day, while the longest run is kept", () => {
    expect(computeStreaks(days(2, 3, 4, 5, 9), today)).toEqual({ current: 0, longest: 4, activeToday: false });
  });

  it("crosses month and year boundaries", () => {
    const s = new Set(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(computeStreaks(s, "2027-01-01").current).toBe(3);
  });

  it("falls back to UTC for an unknown time zone", () => {
    expect(safeTimeZone("Africa/Mogadishu")).toBe("Africa/Mogadishu");
    expect(safeTimeZone("Not/AZone")).toBe("UTC");
    expect(safeTimeZone(undefined)).toBe("UTC");
  });
});

describe("insights API", () => {
  it("counts only the caller's own items and activity", async () => {
    const alice = await newUser("ins-alice");
    const bob = await newUser("ins-bob");
    await createNote(alice, "Alice one", "three little words");
    await createNote(alice, "Alice two", "two words");
    await createNote(bob, "Bob only", "bob writes many many many words here");

    const res = await alice.get("/api/insights?tz=Africa/Mogadishu");
    expect(res.status).toBe(200);
    expect(res.body.timeZone).toBe("Africa/Mogadishu");
    expect(res.body.totals).toMatchObject({ notes: 2, documents: 0, bookmarks: 0, items: 2, words: 5, capturedThisWeek: 2 });
    expect(res.body.streak).toMatchObject({ current: 1, activeToday: true });
    expect(res.body.heatmap.days).toEqual([{ day: res.body.today, count: 2 }]);
    expect(res.body.growth).toHaveLength(12);
    expect(res.body.growth.at(-1)).toMatchObject({ notes: 2 });
  });

  it("requires sign-in", async () => {
    const { client } = await import("./helpers.js");
    expect((await client().get("/api/insights")).status).toBe(401);
    expect((await client().get("/api/insights/rediscover")).status).toBe(401);
  });
});

describe("rediscover API", () => {
  it("returns nothing for an empty vault", async () => {
    const u = await newUser("rd-empty");
    const res = await u.get("/api/insights/rediscover");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ item: null, related: [], total: 0 });
  });

  it("prefers older items, is stable for the day and steps through the rest", async () => {
    const u = await newUser("rd-owner");
    const other = await newUser("rd-other");
    const titles = ["Old A", "Old B", "Old C"];
    for (const t of titles) {
      const n = await createNote(u, t, `${t} body`);
      await prisma.resource.update({ where: { id: n.id }, data: { createdAt: new Date(Date.now() - 30 * DAY) } });
    }
    await createNote(u, "Brand new", "just saved");
    await createNote(other, "Not yours", "secret");

    const first = await u.get("/api/insights/rediscover?tz=UTC");
    expect(first.status).toBe(200);
    expect(first.body.total).toBe(3);
    expect(titles).toContain(first.body.item.title);
    expect((await u.get("/api/insights/rediscover?tz=UTC")).body.item.id).toBe(first.body.item.id);

    const seen = new Set<string>();
    for (let s = 0; s < 3; s++) seen.add((await u.get(`/api/insights/rediscover?tz=UTC&shuffle=${s}`)).body.item.title);
    expect([...seen].sort()).toEqual(titles);
  });

  it("only relates items from the caller's own vault", async () => {
    const u = await newUser("rd-rel");
    const other = await newUser("rd-rel-other");
    const tag = await u.post("/api/tags", { name: "shared-topic", color: "blue" });
    expect(tag.status).toBe(201);
    const tagId = tag.body.tag.id as string;
    const a = await createNote(u, "Topic A", "about the topic", { tagIds: [tagId] });
    await createNote(u, "Topic B", "also about the topic", { tagIds: [tagId] });
    await createNote(other, "Topic C", "about the topic too");
    await prisma.resource.update({ where: { id: a.id }, data: { createdAt: new Date(Date.now() - 30 * DAY) } });

    const res = await u.get("/api/insights/rediscover?tz=UTC");
    expect(res.body.item.id).toBe(a.id);
    const titles = res.body.related.map((r: { title: string }) => r.title);
    expect(titles).toContain("Topic B");
    expect(titles).not.toContain("Topic C");
  });
});
