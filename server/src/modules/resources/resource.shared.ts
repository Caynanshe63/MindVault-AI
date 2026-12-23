import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import type { Prisma, ResourceType } from "../../generated/prisma/client.js";

// Shared by notes, bookmarks, documents and the knowledge library.

export type Label = { id: string; name: string; color: string };

/** Relations every resource DTO shows: its collection and tags. */
export const labelInclude = {
  collection: { select: { id: true, name: true, color: true } },
  tags: {
    select: { tag: { select: { id: true, name: true, color: true } } },
    orderBy: { tag: { name: "asc" } },
  },
} satisfies Prisma.ResourceInclude;

type WithLabels = Prisma.ResourceGetPayload<{ include: typeof labelInclude }>;

export function toLabels(r: Pick<WithLabels, "collection" | "tags">) {
  return {
    collection: r.collection ? { ...r.collection, color: r.collection.color ?? "violet" } : null,
    tags: r.tags.map(({ tag }) => ({ ...tag, color: tag.color ?? "violet" })) as Label[],
  };
}

/** Fields shared by every resource DTO. */
export function baseResourceDto(r: WithLabels) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    ...toLabels(r),
    isPinned: r.isPinned,
    isFavorite: r.isFavorite,
    archivedAt: r.archivedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

/** Base filter: the caller's own resources of one type. */
export function ownResources(userId: string, type?: ResourceType): Prisma.ResourceWhereInput {
  return type ? { userId, type } : { userId };
}

/** A resource may only point at the caller's own collection and tags. */
export async function assertOwnsLinks(userId: string, collectionId?: string | null, tagIds?: string[]) {
  if (collectionId) {
    const found = await prisma.collection.count({ where: { id: collectionId, userId } });
    if (!found) throw HttpError.badRequest("Collection not found");
  }
  if (tagIds && tagIds.length > 0) {
    const found = await prisma.tag.count({ where: { id: { in: tagIds }, userId } });
    if (found !== tagIds.length) throw HttpError.badRequest("One or more tags were not found");
  }
}

export const connectTags = (tagIds: string[]) => tagIds.map((id) => ({ tag: { connect: { id } } }));

/** Prisma data for the fields every resource update shares (labels, pin, favorite, archive). */
export function commonUpdateData(
  input: {
    title?: string | undefined;
    description?: string | null | undefined;
    collectionId?: string | null | undefined;
    tagIds?: string[] | undefined;
    isPinned?: boolean | undefined;
    isFavorite?: boolean | undefined;
    archived?: boolean | undefined;
  },
  existingArchivedAt: Date | null,
): Prisma.ResourceUpdateInput {
  const data: Prisma.ResourceUpdateInput = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.isPinned !== undefined) data.isPinned = input.isPinned;
  if (input.isFavorite !== undefined) data.isFavorite = input.isFavorite;
  if (input.archived !== undefined) {
    data.archivedAt = input.archived ? (existingArchivedAt ?? new Date()) : null;
    if (input.archived) data.isPinned = false; // archived items leave the pinned list
  }
  if (input.collectionId !== undefined) {
    data.collection = input.collectionId ? { connect: { id: input.collectionId } } : { disconnect: true };
  }
  if (input.tagIds !== undefined) {
    // Replace the tag set atomically: remove all links, then add the requested ones.
    data.tags = { deleteMany: {}, create: connectTags(input.tagIds) };
  }
  return data;
}

/** Which activity to record for an update. */
export function updateAction(input: { archived?: boolean | undefined; isFavorite?: boolean | undefined }) {
  if (input.archived === true) return "ARCHIVED" as const;
  if (input.archived === false) return "RESTORED" as const;
  if (input.isFavorite === true) return "FAVORITED" as const;
  return "UPDATED" as const;
}

/** Applies the all/pinned/favorites/archived view to a where clause. */
export function applyViewFilter(where: Prisma.ResourceWhereInput, filter: "all" | "pinned" | "favorites" | "archived") {
  switch (filter) {
    case "archived":
      where.archivedAt = { not: null };
      break;
    case "pinned":
      where.archivedAt = null;
      where.isPinned = true;
      break;
    case "favorites":
      where.archivedAt = null;
      where.isFavorite = true;
      break;
    default:
      where.archivedAt = null;
  }
}

// ── Shared zod pieces ──

const id = z.string().min(1).max(64);
export const collectionIdField = id.nullable();
export const tagIdsField = z
  .array(id)
  .max(20, "At most 20 tags")
  .transform((ids) => [...new Set(ids)]);
export const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long`)
    .transform((v) => (v === "" ? null : v))
    .nullable();

export const listQueryBase = z.object({
  search: z.string().trim().max(200).optional(),
  filter: z.enum(["all", "pinned", "favorites", "archived"]).default("all"),
  collectionId: id.optional(),
  tagId: id.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

export const resourceFlags = {
  isPinned: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  archived: z.boolean().optional(),
};

export function paginate(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, hasMore: page * pageSize < total };
}
