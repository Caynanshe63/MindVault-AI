import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { recordActivity } from "../../lib/activity.js";
import { scheduleIndex } from "../ai/indexing.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  applyViewFilter,
  assertOwnsLinks,
  baseResourceDto,
  commonUpdateData,
  connectTags,
  labelInclude,
  ownResources,
  paginate,
  updateAction,
} from "../resources/resource.shared.js";
import type { CreateBookmarkInput, ListBookmarksQuery, UpdateBookmarkInput } from "./bookmarks.schemas.js";

const bookmarkInclude = { ...labelInclude, bookmark: true } satisfies Prisma.ResourceInclude;
type BookmarkRecord = Prisma.ResourceGetPayload<{ include: typeof bookmarkInclude }>;

export type BookmarkDto = ReturnType<typeof toBookmarkDto>;

function toBookmarkDto(r: BookmarkRecord) {
  return {
    ...baseResourceDto(r),
    url: r.bookmark?.url ?? "",
    domain: r.bookmark?.domain ?? "",
  };
}

/** "https://www.react.dev/learn" → "react.dev" */
export function domainOf(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
}

const ownBookmarks = (userId: string) => ownResources(userId, "BOOKMARK");

async function findOwnBookmark(userId: string, id: string): Promise<BookmarkRecord> {
  const bookmark = await prisma.resource.findFirst({
    where: { ...ownBookmarks(userId), id },
    include: bookmarkInclude,
  });
  if (!bookmark) throw HttpError.notFound("Bookmark not found");
  return bookmark;
}

export async function listBookmarks(userId: string, query: ListBookmarksQuery) {
  const where: Prisma.ResourceWhereInput = { ...ownBookmarks(userId) };
  applyViewFilter(where, query.filter);
  if (query.collectionId) where.collectionId = query.collectionId;
  if (query.tagId) where.tags = { some: { tagId: query.tagId } };
  if (query.domain) where.bookmark = { domain: query.domain.toLowerCase() };

  if (query.search) {
    const contains = { contains: query.search, mode: "insensitive" as const };
    where.OR = [
      { title: contains },
      { description: contains },
      { bookmark: { url: contains } },
      { tags: { some: { tag: { name: contains } } } },
    ];
  }

  const active = { ...ownBookmarks(userId), archivedAt: null };
  const [rows, matching, total, favorites, archived, domains] = await prisma.$transaction([
    prisma.resource.findMany({
      where,
      include: bookmarkInclude,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.resource.count({ where }),
    prisma.resource.count({ where: active }),
    prisma.resource.count({ where: { ...active, isFavorite: true } }),
    prisma.resource.count({ where: { ...ownBookmarks(userId), archivedAt: { not: null } } }),
    prisma.bookmark.groupBy({
      by: ["domain"],
      where: { resource: active },
      orderBy: { domain: "asc" },
    }),
  ]);

  return {
    bookmarks: rows.map(toBookmarkDto),
    pagination: paginate(query.page, query.pageSize, matching),
    stats: { total, favorites, archived, websites: domains.length },
  };
}

export async function createBookmark(userId: string, input: CreateBookmarkInput): Promise<BookmarkDto> {
  await assertOwnsLinks(userId, input.collectionId, input.tagIds);
  const domain = domainOf(input.url);

  const created = await prisma.resource.create({
    data: {
      user: { connect: { id: userId } },
      type: "BOOKMARK",
      title: input.title ?? domain,
      description: input.description ?? null,
      ...(input.collectionId && { collection: { connect: { id: input.collectionId } } }),
      tags: { create: connectTags(input.tagIds) },
      bookmark: { create: { url: input.url, domain } },
    },
    include: bookmarkInclude,
  });

  await recordActivity(userId, "CREATED", created.id, { type: "BOOKMARK", title: created.title });
  scheduleIndex(created.id);
  return toBookmarkDto(created);
}

export async function updateBookmark(userId: string, id: string, input: UpdateBookmarkInput): Promise<BookmarkDto> {
  const existing = await findOwnBookmark(userId, id);
  await assertOwnsLinks(userId, input.collectionId, input.tagIds);

  const data = commonUpdateData(input, existing.archivedAt);
  if (input.url !== undefined) data.bookmark = { update: { url: input.url, domain: domainOf(input.url) } };

  const updated = await prisma.resource.update({ where: { id, userId }, data, include: bookmarkInclude });
  await recordActivity(userId, updateAction(input), id, { type: "BOOKMARK", title: updated.title });
  scheduleIndex(id);
  return toBookmarkDto(updated);
}

export async function deleteBookmark(userId: string, id: string): Promise<void> {
  const existing = await findOwnBookmark(userId, id);
  await prisma.resource.delete({ where: { id, userId } });
  await recordActivity(userId, "DELETED", null, { type: "BOOKMARK", title: existing.title });
}
