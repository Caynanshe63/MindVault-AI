import { createHash, randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { getAiProvider, type AiProvider } from "./provider.js";
import { chunkText } from "./chunking.js";
import { runInBackground } from "../../lib/background.js";

const resourceTextInclude = {
  note: { select: { contentText: true } },
  document: { select: { extractedText: true, status: true } },
  bookmark: { select: { url: true } },
} as const;

type ResourceWithText = Prisma.ResourceGetPayload<{ include: typeof resourceTextInclude }>;

/** The text AI reads for a resource: what it is called, what it says, where it came from. */
export function resourceText(resource: ResourceWithText): string {
  const header = [resource.title, resource.description].filter(Boolean).join("\n\n");
  let body = "";
  if (resource.note) body = resource.note.contentText;
  else if (resource.document?.status === "READY") body = resource.document.extractedText ?? "";
  else if (resource.bookmark) body = resource.bookmark.url;
  // The header joins page 1, so form-feed page breaks in documents still map to real page numbers.
  return `${header}\n\n${body}`.trim();
}

export async function loadResourceWithText(userId: string, resourceId: string) {
  return prisma.resource.findFirst({ where: { id: resourceId, userId }, include: resourceTextInclude });
}

const toVectorLiteral = (vector: number[]) => `[${vector.join(",")}]`;

/**
 * Re-chunks and re-embeds one resource. Skips the work when the text and model are
 * unchanged since the last run, so toggling a favorite or pin costs nothing.
 */
export async function indexResource(provider: AiProvider, resourceId: string): Promise<"indexed" | "unchanged" | "missing"> {
  const resource = await prisma.resource.findUnique({ where: { id: resourceId }, include: resourceTextInclude });
  if (!resource) return "missing";

  const text = resourceText(resource);
  const hash = createHash("sha256").update(`${provider.embeddingModel}\n${text}`).digest("hex");
  if (resource.indexHash === hash) return "unchanged";

  const chunks = chunkText(text);
  const vectors = chunks.length > 0 ? await provider.embed(chunks.map((c) => c.content), "document") : [];
  const rows = chunks.map((chunk, index) => ({ ...chunk, index, id: randomUUID(), vector: vectors[index]! }));

  await prisma.$transaction(async (tx) => {
    await tx.resourceChunk.deleteMany({ where: { resourceId } }); // embeddings cascade
    if (rows.length > 0) {
      await tx.resourceChunk.createMany({
        data: rows.map((r) => ({
          id: r.id,
          userId: resource.userId,
          resourceId,
          index: r.index,
          content: r.content,
          pageNumber: r.pageNumber,
          tokenCount: Math.ceil(r.content.length / 4),
        })),
      });
      const values = rows.map(
        (r) =>
          Prisma.sql`(${randomUUID()}, ${r.id}, ${resource.userId}, ${provider.embeddingModel}, ${toVectorLiteral(r.vector)}::vector)`,
      );
      await tx.$executeRaw`INSERT INTO "Embedding" ("id", "chunkId", "userId", "model", "vector") VALUES ${Prisma.join(values)}`;
    }
    // Raw update: going through Prisma would bump updatedAt and reorder "recent" lists.
    await tx.$executeRaw`UPDATE "Resource" SET "indexHash" = ${hash}, "indexedAt" = NOW() WHERE "id" = ${resourceId}`;
  });

  if (rows.length > 0) {
    await prisma.usageRecord.create({
      data: { userId: resource.userId, kind: "EMBEDDING", quantity: rows.length, model: provider.embeddingModel },
    });
  }
  return "indexed";
}

// One indexing run per resource at a time; edits arriving mid-run trigger one more run afterwards.
const running = new Set<string>();
const rerun = new Set<string>();

async function runExclusive(provider: AiProvider, resourceId: string): Promise<void> {
  if (running.has(resourceId)) {
    rerun.add(resourceId);
    return;
  }
  running.add(resourceId);
  try {
    await indexResource(provider, resourceId);
  } catch (err) {
    // A resource deleted mid-run fails its foreign keys; anything else is worth a log line.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003")) {
      console.error(`Indexing resource ${resourceId} failed:`, err instanceof Error ? err.message : err);
    }
  } finally {
    running.delete(resourceId);
    if (rerun.delete(resourceId)) runInBackground(runExclusive(provider, resourceId));
  }
}

/**
 * Queues a background re-index after a resource changes. Never throws and never
 * delays the request: search simply catches up a moment later.
 */
export function scheduleIndex(resourceId: string): void {
  const provider = getAiProvider();
  if (provider) runInBackground(runExclusive(provider, resourceId));
}

const backfilling = new Set<string>();

/** Starts indexing, in the background, every resource of a user that has never been embedded. */
export async function backfillUser(userId: string): Promise<number> {
  const provider = getAiProvider();
  if (!provider || backfilling.has(userId)) return 0;
  const ids = await prisma.resource.findMany({ where: { userId, indexHash: null }, select: { id: true }, take: 500 });
  if (ids.length === 0) return 0;

  backfilling.add(userId);
  runInBackground(
    (async () => {
      try {
        for (const { id } of ids) await runExclusive(provider, id);
      } finally {
        backfilling.delete(userId);
      }
    })(),
  );
  return ids.length;
}
