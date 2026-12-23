import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import type { Prisma, ResourceType } from "../../generated/prisma/client.js";
import { baseResourceDto, labelInclude, ownResources, paginate } from "../resources/resource.shared.js";

export const libraryQuerySchema = z.object({
  type: z.enum(["note", "document", "bookmark"]).optional(),
  search: z.string().trim().max(200).optional(),
  collectionId: z.string().max(64).optional(),
  tagId: z.string().max(64).optional(),
  favorites: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  archived: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .default(false),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.enum(["newest", "oldest", "updated", "title"]).default("updated"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});
export type LibraryQuery = z.infer<typeof libraryQuerySchema>;

const TYPE_MAP: Record<NonNullable<LibraryQuery["type"]>, ResourceType> = {
  note: "NOTE",
  document: "DOCUMENT",
  bookmark: "BOOKMARK",
};

const libraryInclude = {
  ...labelInclude,
  note: { select: { contentText: true } },
  bookmark: { select: { url: true, domain: true } },
  document: { select: { originalName: true, mimeType: true, sizeBytes: true, status: true, pageCount: true } },
} satisfies Prisma.ResourceInclude;
type LibraryRecord = Prisma.ResourceGetPayload<{ include: typeof libraryInclude }>;

const SNIPPET = 220;

/** One shape for every resource type, so the library can list them side by side. */
export function toLibraryItem(r: LibraryRecord) {
  const base = { ...baseResourceDto(r), type: r.type };
  switch (r.type) {
    case "NOTE":
      return { ...base, snippet: (r.note?.contentText ?? "").slice(0, SNIPPET) };
    case "BOOKMARK":
      return { ...base, snippet: r.description ?? r.bookmark?.url ?? "", url: r.bookmark?.url, domain: r.bookmark?.domain };
    case "DOCUMENT":
      return {
        ...base,
        snippet: r.description ?? r.document?.originalName ?? "",
        fileName: r.document?.originalName,
        mimeType: r.document?.mimeType,
        sizeBytes: r.document?.sizeBytes,
        pageCount: r.document?.pageCount,
        status: r.document?.status,
      };
  }
}

export { libraryInclude };

export async function listLibrary(userId: string, query: LibraryQuery) {
  const where: Prisma.ResourceWhereInput = {
    ...ownResources(userId),
    archivedAt: query.archived ? { not: null } : null,
  };
  if (query.type) where.type = TYPE_MAP[query.type];
  if (query.favorites) where.isFavorite = true;
  if (query.collectionId) where.collectionId = query.collectionId;
  if (query.tagId) where.tags = { some: { tagId: query.tagId } };
  if (query.from || query.to) where.createdAt = { ...(query.from && { gte: query.from }), ...(query.to && { lte: query.to }) };

  if (query.search) {
    const contains = { contains: query.search, mode: "insensitive" as const };
    where.OR = [
      { title: contains },
      { description: contains },
      { note: { contentText: contains } },
      { bookmark: { url: contains } },
      { document: { originalName: contains } },
      { document: { extractedText: contains } },
      { tags: { some: { tag: { name: contains } } } },
    ];
  }

  const orderBy: Prisma.ResourceOrderByWithRelationInput[] =
    query.sort === "newest" ? [{ createdAt: "desc" }]
    : query.sort === "oldest" ? [{ createdAt: "asc" }]
    : query.sort === "title" ? [{ title: "asc" }]
    : [{ updatedAt: "desc" }];

  // Per-type counts ignore the type filter, so the tabs always show their totals.
  const countWhere: Prisma.ResourceWhereInput = { ...where };
  delete countWhere.type;

  const [rows, matching, byType] = await prisma.$transaction([
    prisma.resource.findMany({
      where,
      include: libraryInclude,
      orderBy: [...orderBy, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.resource.count({ where }),
    prisma.resource.groupBy({ by: ["type"], where: countWhere, orderBy: { type: "asc" }, _count: { _all: true } }),
  ]);

  const counts = { all: 0, note: 0, document: 0, bookmark: 0 };
  for (const row of byType) {
    const n = (row._count as { _all: number })._all;
    counts[row.type.toLowerCase() as "note" | "document" | "bookmark"] = n;
    counts.all += n;
  }

  return { items: rows.map(toLibraryItem), pagination: paginate(query.page, query.pageSize, matching), counts };
}
