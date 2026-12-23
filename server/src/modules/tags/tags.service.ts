import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { isUniqueViolation } from "../../lib/validation.js";
import type { Tag } from "../../generated/prisma/client.js";
import type { CreateTagInput, UpdateTagInput } from "./tags.schemas.js";

export type TagDto = {
  id: string;
  name: string;
  color: string;
  resourceCount: number;
  createdAt: Date;
};

function toDto(t: Tag, resourceCount: number): TagDto {
  return { id: t.id, name: t.name, color: t.color ?? "violet", resourceCount, createdAt: t.createdAt };
}

const activeResourceCount = {
  _count: { select: { resources: { where: { resource: { archivedAt: null } } } } },
} as const;

const duplicateName = () => HttpError.conflict("This tag already exists");

async function assertNameAvailable(userId: string, name: string, exceptId?: string) {
  const clash = await prisma.tag.findFirst({
    where: { userId, name: { equals: name, mode: "insensitive" }, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });
  if (clash) throw duplicateName();
}

async function findOwn(userId: string, id: string) {
  const tag = await prisma.tag.findFirst({ where: { id, userId } });
  if (!tag) throw HttpError.notFound("Tag not found");
  return tag;
}

export async function listTags(userId: string): Promise<TagDto[]> {
  const rows = await prisma.tag.findMany({
    where: { userId },
    include: activeResourceCount,
    orderBy: { name: "asc" },
  });
  return rows.map((t) => toDto(t, t._count.resources));
}

export async function createTag(userId: string, input: CreateTagInput): Promise<TagDto> {
  await assertNameAvailable(userId, input.name);
  try {
    const created = await prisma.tag.create({ data: { userId, name: input.name, color: input.color } });
    return toDto(created, 0);
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateName();
    throw err;
  }
}

export async function updateTag(userId: string, id: string, input: UpdateTagInput): Promise<TagDto> {
  await findOwn(userId, id);
  if (input.name !== undefined) await assertNameAvailable(userId, input.name, id);

  try {
    const updated = await prisma.tag.update({
      where: { id, userId },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.color !== undefined && { color: input.color }),
      },
      include: activeResourceCount,
    });
    return toDto(updated, updated._count.resources);
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateName();
    throw err;
  }
}

/** Removes the tag from every resource (ResourceTag rows cascade); the resources themselves stay. */
export async function deleteTag(userId: string, id: string): Promise<void> {
  await findOwn(userId, id);
  await prisma.tag.delete({ where: { id, userId } });
}
