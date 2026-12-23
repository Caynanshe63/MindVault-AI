import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { isUniqueViolation } from "../../lib/validation.js";
import type { Collection } from "../../generated/prisma/client.js";
import type { CreateCollectionInput, UpdateCollectionInput } from "./collections.schemas.js";

export type CollectionDto = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  resourceCount: number;
  createdAt: Date;
  updatedAt: Date;
};

function toDto(c: Collection, resourceCount: number): CollectionDto {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    color: c.color ?? "violet",
    icon: c.icon ?? "book",
    resourceCount,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

/** Archived resources are not counted, matching what the Notes page shows. */
const activeResourceCount = { _count: { select: { resources: { where: { archivedAt: null } } } } } as const;

const duplicateName = () => HttpError.conflict("You already have a collection with this name");

/** Case-insensitive name check ("React" and "react" are the same collection). */
async function assertNameAvailable(userId: string, name: string, exceptId?: string) {
  const clash = await prisma.collection.findFirst({
    where: { userId, name: { equals: name, mode: "insensitive" }, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });
  if (clash) throw duplicateName();
}

async function findOwn(userId: string, id: string) {
  const collection = await prisma.collection.findFirst({ where: { id, userId } });
  if (!collection) throw HttpError.notFound("Collection not found");
  return collection;
}

export async function listCollections(userId: string): Promise<CollectionDto[]> {
  const rows = await prisma.collection.findMany({
    where: { userId },
    include: activeResourceCount,
    orderBy: { name: "asc" },
  });
  return rows.map((c) => toDto(c, c._count.resources));
}

export async function createCollection(userId: string, input: CreateCollectionInput): Promise<CollectionDto> {
  await assertNameAvailable(userId, input.name);
  try {
    const created = await prisma.collection.create({
      data: {
        userId,
        name: input.name,
        description: input.description ?? null,
        color: input.color,
        icon: input.icon,
      },
    });
    return toDto(created, 0);
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateName();
    throw err;
  }
}

export async function updateCollection(
  userId: string,
  id: string,
  input: UpdateCollectionInput,
): Promise<CollectionDto> {
  await findOwn(userId, id);
  if (input.name !== undefined) await assertNameAvailable(userId, input.name, id);

  try {
    const updated = await prisma.collection.update({
      where: { id, userId },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.color !== undefined && { color: input.color }),
        ...(input.icon !== undefined && { icon: input.icon }),
      },
      include: activeResourceCount,
    });
    return toDto(updated, updated._count.resources);
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateName();
    throw err;
  }
}

/** Deleting a collection keeps its resources; they simply become uncategorized (FK is SET NULL). */
export async function deleteCollection(userId: string, id: string): Promise<void> {
  await findOwn(userId, id);
  await prisma.collection.delete({ where: { id, userId } });
}
