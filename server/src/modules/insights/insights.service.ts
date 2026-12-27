import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import type { Prisma, ResourceType } from "../../generated/prisma/client.js";
import { getAiProvider } from "../ai/provider.js";
import { libraryInclude, toLibraryItem } from "../library/library.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;
/** 53 weeks: enough for a full year of heatmap columns whatever weekday today is. */
export const HEATMAP_DAYS = 371;
const GROWTH_MONTHS = 12;

const tzField = z.string().max(64).optional();
export const insightsQuerySchema = z.object({ tz: tzField });
export const rediscoverQuerySchema = z.object({
  tz: tzField,
  /** Bumped by "show another": steps through the candidates one by one. */
  shuffle: z.coerce.number().int().min(0).max(10_000).default(0),
});

/** The browser's IANA zone if it is a real one, else UTC. Days and streaks are counted in it. */
export function safeTimeZone(tz: string | undefined): string {
  if (!tz) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

/** YYYY-MM-DD of `date` on the wall clock of `tz`. */
export function localDay(date: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Current streak counts back from today; a day with nothing yet does not break it
 * until that day is over, so it counts back from yesterday instead.
 */
export function computeStreaks(activeDays: Set<string>, today: string) {
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (activeDays.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of [...activeDays].sort()) {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
  }
  return { current, longest, activeToday: activeDays.has(today) };
}

const TYPE_KEY: Record<ResourceType, "notes" | "documents" | "bookmarks"> = {
  NOTE: "notes",
  DOCUMENT: "documents",
  BOOKMARK: "bookmarks",
};

export async function getInsights(userId: string, tz: string) {
  const now = new Date();
  const today = localDay(now, tz);
  const since = new Date(now.getTime() - (HEATMAP_DAYS + 1) * DAY_MS);

  const [dayRows, monthRows, wordRows, tags, thisWeek, lastWeek] = await Promise.all([
    // Viewing is not counted: the heatmap shows capturing, editing and asking.
    prisma.$queryRaw<{ day: string; count: number }[]>`
      SELECT to_char((a."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS "day", count(*)::int AS "count"
      FROM "Activity" a
      WHERE a."userId" = ${userId} AND a."action" <> 'VIEWED' AND a."createdAt" >= ${since}
      GROUP BY 1`,
    prisma.$queryRaw<{ month: string; type: ResourceType; count: number }[]>`
      SELECT to_char((r."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}, 'YYYY-MM') AS "month", r."type", count(*)::int AS "count"
      FROM "Resource" r
      WHERE r."userId" = ${userId} AND r."archivedAt" IS NULL
      GROUP BY 1, 2`,
    prisma.$queryRaw<{ words: number }[]>`
      SELECT COALESCE(sum(array_length(regexp_split_to_array(btrim(n."contentText"), '[[:space:]]+'), 1)), 0)::int AS "words"
      FROM "Note" n
      JOIN "Resource" r ON r."id" = n."resourceId"
      WHERE r."userId" = ${userId} AND r."archivedAt" IS NULL AND btrim(n."contentText") <> ''`,
    prisma.tag.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        color: true,
        _count: { select: { resources: { where: { resource: { archivedAt: null } } } } },
      },
    }),
    prisma.resource.count({ where: { userId, createdAt: { gte: new Date(now.getTime() - 7 * DAY_MS) } } }),
    prisma.resource.count({
      where: {
        userId,
        createdAt: { gte: new Date(now.getTime() - 14 * DAY_MS), lt: new Date(now.getTime() - 7 * DAY_MS) },
      },
    }),
  ]);

  // Heatmap and streaks
  const start = addDays(today, -(HEATMAP_DAYS - 1));
  const days = dayRows.filter((d) => d.day >= start && d.day <= today).sort((a, b) => a.day.localeCompare(b.day));
  const activeDays = new Set(days.map((d) => d.day));
  const weekdays = [0, 0, 0, 0, 0, 0, 0]; // Monday first
  for (const d of days) weekdays[(new Date(`${d.day}T00:00:00Z`).getUTCDay() + 6) % 7]! += d.count;

  // Totals by type, and cumulative growth over the last 12 months
  const totals = { notes: 0, documents: 0, bookmarks: 0 };
  for (const row of monthRows) totals[TYPE_KEY[row.type]] += row.count;

  const months: string[] = [];
  const [y, m] = today.split("-").map(Number) as [number, number];
  for (let i = GROWTH_MONTHS - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const running = { notes: 0, documents: 0, bookmarks: 0 };
  for (const row of monthRows) if (row.month < months[0]!) running[TYPE_KEY[row.type]] += row.count;
  const growth = months.map((month) => {
    for (const row of monthRows) if (row.month === month) running[TYPE_KEY[row.type]] += row.count;
    return { month, ...running };
  });

  const topTags = tags
    .map((t) => ({ id: t.id, name: t.name, color: t.color ?? "violet", count: t._count.resources }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8);

  return {
    timeZone: tz,
    today,
    heatmap: { start, end: today, days },
    streak: computeStreaks(activeDays, today),
    activeDays: activeDays.size,
    totals: {
      ...totals,
      items: totals.notes + totals.documents + totals.bookmarks,
      words: wordRows[0]?.words ?? 0,
      capturedThisWeek: thisWeek,
      capturedLastWeek: lastWeek,
    },
    growth,
    weekdays,
    topTags,
  };
}

type LibraryRecord = Prisma.ResourceGetPayload<{ include: typeof libraryInclude }>;
type Related = ReturnType<typeof toLibraryItem> & { reason: "similar" | "shared" };

/**
 * Items closest in meaning (by the average of the item's chunk vectors), topped up
 * with items sharing a tag or collection when AI is off or finds too few.
 */
async function relatedTo(userId: string, resource: LibraryRecord, limit = 3): Promise<Related[]> {
  const related: Related[] = [];
  const provider = getAiProvider();

  if (provider) {
    const rows = await prisma.$queryRaw<{ resourceId: string; score: number }[]>`
      WITH target AS (
        SELECT avg(e."vector") AS "v"
        FROM "Embedding" e
        JOIN "ResourceChunk" c ON c."id" = e."chunkId"
        WHERE c."resourceId" = ${resource.id} AND e."userId" = ${userId} AND e."model" = ${provider.embeddingModel}
      )
      SELECT c."resourceId", max(1 - (e."vector" <=> t."v")) AS "score"
      FROM target t, "Embedding" e
      JOIN "ResourceChunk" c ON c."id" = e."chunkId"
      JOIN "Resource" r ON r."id" = c."resourceId"
      WHERE t."v" IS NOT NULL AND e."userId" = ${userId} AND e."model" = ${provider.embeddingModel}
        AND r."archivedAt" IS NULL AND c."resourceId" <> ${resource.id}
      GROUP BY c."resourceId"
      ORDER BY "score" DESC
      LIMIT ${limit}`;
    const ids = rows.filter((r) => Number(r.score) >= provider.relevanceFloor).map((r) => r.resourceId);
    if (ids.length > 0) {
      const found = await prisma.resource.findMany({ where: { id: { in: ids }, userId }, include: libraryInclude });
      for (const id of ids) {
        const r = found.find((f) => f.id === id);
        if (r) related.push({ ...toLibraryItem(r), reason: "similar" });
      }
    }
  }

  const tagIds = resource.tags.map((t) => t.tag.id);
  const shared: Prisma.ResourceWhereInput[] = [];
  if (tagIds.length > 0) shared.push({ tags: { some: { tagId: { in: tagIds } } } });
  if (resource.collectionId) shared.push({ collectionId: resource.collectionId });

  if (related.length < limit && shared.length > 0) {
    const more = await prisma.resource.findMany({
      where: { userId, archivedAt: null, id: { notIn: [resource.id, ...related.map((r) => r.id)] }, OR: shared },
      include: libraryInclude,
      orderBy: { updatedAt: "desc" },
      take: limit - related.length,
    });
    for (const r of more) related.push({ ...toLibraryItem(r), reason: "shared" });
  }
  return related;
}

/**
 * Something saved a while ago and not opened lately: the same pick all day,
 * a new one tomorrow, and "show another" steps through the rest.
 */
export async function rediscover(userId: string, tz: string, shuffle: number) {
  const now = Date.now();
  const forgotten: Prisma.ResourceWhereInput = {
    userId,
    archivedAt: null,
    createdAt: { lt: new Date(now - 3 * DAY_MS) },
    OR: [{ lastViewedAt: null }, { lastViewedAt: { lt: new Date(now - 7 * DAY_MS) } }],
  };
  let where = forgotten;
  let total = await prisma.resource.count({ where });
  if (total === 0) {
    where = { userId, archivedAt: null };
    total = await prisma.resource.count({ where });
  }
  if (total === 0) return { item: null, related: [], total: 0 };

  const seed = createHash("sha256").update(`${userId}:${localDay(new Date(), tz)}`).digest().readUInt32BE(0);
  const [picked] = await prisma.resource.findMany({
    where,
    include: libraryInclude,
    orderBy: { id: "asc" },
    skip: (seed + shuffle) % total,
    take: 1,
  });
  if (!picked) return { item: null, related: [], total: 0 };

  return { item: toLibraryItem(picked), related: await relatedTo(userId, picked), total };
}
