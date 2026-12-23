import { prisma } from "../../lib/prisma.js";
import { Prisma, type ResourceType } from "../../generated/prisma/client.js";
import type { AiProvider } from "./provider.js";

export type RetrievedChunk = {
  chunkId: string;
  resourceId: string;
  resourceType: ResourceType;
  title: string;
  content: string;
  pageNumber: number | null;
  /** Set for bookmarks so a source can open the saved link. */
  url: string | null;
  score: number;
};

/**
 * Finds the user's chunks closest in meaning to the query. Ownership is enforced
 * in SQL (`e.userId`), so one user's vectors can never surface in another's results.
 */
export async function searchChunks(
  provider: AiProvider,
  userId: string,
  query: string,
  { limit = 8, collectionId }: { limit?: number; collectionId?: string | null } = {},
): Promise<RetrievedChunk[]> {
  const [vector] = await provider.embed([query], "query");
  const literal = `[${vector!.join(",")}]`;
  const collectionFilter = collectionId ? Prisma.sql`AND r."collectionId" = ${collectionId}` : Prisma.empty;

  const [, rows] = await prisma.$transaction([
    // With a WHERE filter, a plain HNSW scan can stop before finding `limit` matching rows;
    // iterative scans (pgvector >= 0.8) keep walking the graph until enough rows pass the filter.
    prisma.$executeRaw`SET LOCAL hnsw.iterative_scan = relaxed_order`,
    prisma.$queryRaw<RetrievedChunk[]>`
      SELECT c."id" AS "chunkId", c."resourceId", r."type" AS "resourceType", r."title", c."content", c."pageNumber", b."url",
             1 - (e."vector" <=> ${literal}::vector) AS "score"
      FROM "Embedding" e
      JOIN "ResourceChunk" c ON c."id" = e."chunkId"
      JOIN "Resource" r ON r."id" = c."resourceId"
      LEFT JOIN "Bookmark" b ON b."resourceId" = r."id"
      WHERE e."userId" = ${userId} AND e."model" = ${provider.embeddingModel} AND r."archivedAt" IS NULL ${collectionFilter}
      ORDER BY e."vector" <=> ${literal}::vector
      LIMIT ${limit}`,
  ]);

  // relaxed_order may return rows slightly out of order, so sort again here.
  return rows
    .map((r) => ({ ...r, score: Number(r.score) }))
    .filter((r) => r.score >= provider.relevanceFloor)
    .sort((a, b) => b.score - a.score);
}
