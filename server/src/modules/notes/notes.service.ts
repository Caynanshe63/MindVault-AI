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
import type { CreateNoteInput, ListNotesQuery, UpdateNoteInput } from "./notes.schemas.js";

const noteInclude = { ...labelInclude, note: true } satisfies Prisma.ResourceInclude;
type NoteRecord = Prisma.ResourceGetPayload<{ include: typeof noteInclude }>;

export type NoteDto = ReturnType<typeof toNoteDto>;

function toNoteDto(r: NoteRecord) {
  return {
    ...baseResourceDto(r),
    content: r.note?.content ?? "",
    category: r.note?.category ?? null,
  };
}

const ownNotes = (userId: string) => ownResources(userId, "NOTE");

/** Loads one of the user's notes, or 404 — never reveals that another user's note exists. */
async function findOwnNote(userId: string, id: string): Promise<NoteRecord> {
  const note = await prisma.resource.findFirst({
    where: { ...ownNotes(userId), id },
    include: noteInclude,
  });
  if (!note) throw HttpError.notFound("Note not found");
  return note;
}

export async function listNotes(userId: string, query: ListNotesQuery) {
  const where: Prisma.ResourceWhereInput = { ...ownNotes(userId) };
  applyViewFilter(where, query.filter);
  if (query.collectionId) where.collectionId = query.collectionId;
  if (query.tagId) where.tags = { some: { tagId: query.tagId } };

  if (query.search) {
    const contains = { contains: query.search, mode: "insensitive" as const };
    where.OR = [
      { title: contains },
      { note: { contentText: contains } },
      { note: { category: contains } },
      { tags: { some: { tag: { name: contains } } } },
    ];
  }

  const active = { ...ownNotes(userId), archivedAt: null };
  const [rows, matching, total, pinned, favorites, archived] = await prisma.$transaction([
    prisma.resource.findMany({
      where,
      include: noteInclude,
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.resource.count({ where }),
    prisma.resource.count({ where: active }),
    prisma.resource.count({ where: { ...active, isPinned: true } }),
    prisma.resource.count({ where: { ...active, isFavorite: true } }),
    prisma.resource.count({ where: { ...ownNotes(userId), archivedAt: { not: null } } }),
  ]);

  return {
    notes: rows.map(toNoteDto),
    pagination: paginate(query.page, query.pageSize, matching),
    stats: { total, pinned, favorites, archived },
  };
}

export async function getNote(userId: string, id: string): Promise<NoteDto> {
  const note = await findOwnNote(userId, id);
  await prisma.resource.update({ where: { id }, data: { lastViewedAt: new Date() } });
  return toNoteDto(note);
}

export async function createNote(userId: string, input: CreateNoteInput): Promise<NoteDto> {
  await assertOwnsLinks(userId, input.collectionId, input.tagIds);

  const content = input.content.trim();
  const created = await prisma.resource.create({
    data: {
      user: { connect: { id: userId } },
      type: "NOTE",
      title: input.title,
      ...(input.collectionId && { collection: { connect: { id: input.collectionId } } }),
      tags: { create: connectTags(input.tagIds) },
      note: {
        create: {
          content,
          contentText: content, // plain text for now; becomes a stripped copy once rich text lands
          category: input.category ?? null,
        },
      },
    },
    include: noteInclude,
  });

  await recordActivity(userId, "CREATED", created.id, { type: "NOTE", title: created.title });
  scheduleIndex(created.id);
  return toNoteDto(created);
}

export async function updateNote(userId: string, id: string, input: UpdateNoteInput): Promise<NoteDto> {
  const existing = await findOwnNote(userId, id);
  await assertOwnsLinks(userId, input.collectionId, input.tagIds);

  const data = commonUpdateData(input, existing.archivedAt);

  const noteData: Prisma.NoteUpdateWithoutResourceInput = {};
  if (input.content !== undefined) {
    const content = input.content.trim();
    noteData.content = content;
    noteData.contentText = content;
  }
  if (input.category !== undefined) noteData.category = input.category;
  if (Object.keys(noteData).length > 0) data.note = { update: noteData };

  // Ownership was checked above; the userId in `where` is a second guard against races.
  const updated = await prisma.resource.update({ where: { id, userId }, data, include: noteInclude });

  await recordActivity(userId, updateAction(input), id, { type: "NOTE", title: updated.title });
  scheduleIndex(id);
  return toNoteDto(updated);
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  const existing = await findOwnNote(userId, id);
  await prisma.resource.delete({ where: { id, userId } });
  // resourceId is null: the row is gone, so the title is kept in metadata for the activity feed.
  await recordActivity(userId, "DELETED", null, { type: "NOTE", title: existing.title });
}
