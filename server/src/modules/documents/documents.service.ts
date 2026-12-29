import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { recordActivity } from "../../lib/activity.js";
import { scheduleIndex } from "../ai/indexing.js";
import { newStorageKey, storage } from "../../lib/storage.js";
import { PLAN_LIMITS } from "../../lib/plans.js";
import type { Plan, Prisma } from "../../generated/prisma/client.js";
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
import { PAGE_BREAK, detectKind, extractDocumentText } from "./text-extraction.js";
import type { ListDocumentsQuery, UpdateDocumentInput, UploadFields } from "./documents.schemas.js";

const documentInclude = {
  ...labelInclude,
  document: { omit: { extractedText: true } }, // can be megabytes; only the detail view needs it
} satisfies Prisma.ResourceInclude;
type DocumentRecord = Prisma.ResourceGetPayload<{ include: typeof documentInclude }>;

export type DocumentDto = ReturnType<typeof toDocumentDto>;

function toDocumentDto(r: DocumentRecord) {
  const d = r.document;
  return {
    ...baseResourceDto(r),
    fileName: d?.originalName ?? "",
    mimeType: d?.mimeType ?? "",
    sizeBytes: d?.sizeBytes ?? 0,
    pageCount: d?.pageCount ?? null,
    status: d?.status ?? "FAILED",
    errorMessage: d?.errorMessage ?? null,
  };
}

const ownDocuments = (userId: string) => ownResources(userId, "DOCUMENT");

async function findOwnDocument(userId: string, id: string): Promise<DocumentRecord> {
  const doc = await prisma.resource.findFirst({ where: { ...ownDocuments(userId), id }, include: documentInclude });
  if (!doc) throw HttpError.notFound("Document not found");
  return doc;
}

export async function storageUsage(userId: string): Promise<number> {
  const agg = await prisma.document.aggregate({ where: { resource: { userId } }, _sum: { sizeBytes: true } });
  return agg._sum.sizeBytes ?? 0;
}

export async function listDocuments(userId: string, plan: Plan, query: ListDocumentsQuery) {
  const where: Prisma.ResourceWhereInput = { ...ownDocuments(userId) };
  applyViewFilter(where, query.filter);
  if (query.collectionId) where.collectionId = query.collectionId;
  if (query.tagId) where.tags = { some: { tagId: query.tagId } };
  if (query.kind) where.document = { mimeType: query.kind === "pdf" ? "application/pdf" : { startsWith: "text/" } };

  if (query.search) {
    const contains = { contains: query.search, mode: "insensitive" as const };
    where.OR = [
      { title: contains },
      { description: contains },
      { document: { originalName: contains } },
      { document: { extractedText: contains } },
      { tags: { some: { tag: { name: contains } } } },
    ];
  }

  const active = { ...ownDocuments(userId), archivedAt: null };
  const [rows, matching, total, favorites] = await prisma.$transaction([
    prisma.resource.findMany({
      where,
      include: documentInclude,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.resource.count({ where }),
    prisma.resource.count({ where: active }),
    prisma.resource.count({ where: { ...active, isFavorite: true } }),
  ]);

  return {
    documents: rows.map(toDocumentDto),
    pagination: paginate(query.page, query.pageSize, matching),
    stats: {
      total,
      favorites,
      storageUsedBytes: await storageUsage(userId),
      storageLimitBytes: PLAN_LIMITS[plan].storageBytes,
      maxFileBytes: PLAN_LIMITS[plan].maxFileBytes,
    },
  };
}

export async function getDocument(userId: string, id: string) {
  const doc = await findOwnDocument(userId, id);
  const full = await prisma.document.findUnique({ where: { resourceId: id }, select: { extractedText: true } });
  await prisma.resource.update({ where: { id }, data: { lastViewedAt: new Date() } });

  const text = full?.extractedText ?? "";
  return {
    ...toDocumentDto(doc),
    // A readable preview; the full text is used by search and AI on the server.
    textPreview: text.replaceAll(PAGE_BREAK, "\n\n").slice(0, 20_000),
    textLength: text.length,
  };
}

/** Decodes multer's latin1 file name back to UTF-8 and strips path parts and control characters. */
function cleanFileName(raw: string): string {
  const utf8 = Buffer.from(raw, "latin1").toString("utf8");
  const base = utf8.split(/[\\/]/).pop() ?? "document";
  return base.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 255) || "document";
}

export async function uploadDocument(
  userId: string,
  plan: Plan,
  file: { originalname: string; buffer: Buffer; size: number },
  fields: UploadFields,
) {
  const limits = PLAN_LIMITS[plan];
  const fileName = cleanFileName(file.originalname);

  if (file.size === 0) throw HttpError.badRequest("The file is empty");
  if (file.size > limits.maxFileBytes) {
    throw new HttpError(413, "FILE_TOO_LARGE", `Files on your plan can be at most ${Math.round((limits.maxFileBytes / 1024 / 1024) * 10) / 10} MB`);
  }

  const type = detectKind(fileName, file.buffer);
  if (!type) throw HttpError.badRequest("Unsupported file. Upload a PDF, TXT or Markdown (.md) file.");

  if ((await storageUsage(userId)) + file.size > limits.storageBytes) {
    throw new HttpError(403, "STORAGE_LIMIT", "You have reached your storage limit. Delete some documents or upgrade to Pro.");
  }

  await assertOwnsLinks(userId, fields.collectionId, fields.tagIds);

  // Extract first: a broken PDF is still stored, but marked FAILED with a reason.
  let extracted: { text: string; pageCount: number | null } | null = null;
  let errorMessage: string | null = null;
  try {
    extracted = await extractDocumentText(type.kind, file.buffer);
    if (!extracted.text.trim()) errorMessage = "No text found (the file may be a scanned image).";
  } catch {
    errorMessage = "Could not read this file. It may be damaged or password-protected.";
  }

  const storageKey = newStorageKey(userId);
  await storage.put(storageKey, file.buffer);

  try {
    const created = await prisma.resource.create({
      data: {
        user: { connect: { id: userId } },
        type: "DOCUMENT",
        title: fields.title ?? fileName.replace(/\.[^.]+$/, ""),
        description: fields.description ?? null,
        ...(fields.collectionId && { collection: { connect: { id: fields.collectionId } } }),
        tags: { create: connectTags(fields.tagIds ?? []) },
        document: {
          create: {
            originalName: fileName,
            mimeType: type.mime,
            sizeBytes: file.size,
            storageKey,
            pageCount: extracted?.pageCount ?? null,
            extractedText: extracted?.text ?? null,
            status: extracted && !errorMessage ? "READY" : "FAILED",
            errorMessage,
          },
        },
      },
      include: documentInclude,
    });

    await prisma.usageRecord.create({ data: { userId, kind: "STORAGE", quantity: file.size } });
    await recordActivity(userId, "UPLOADED", created.id, { type: "DOCUMENT", title: created.title });
    scheduleIndex(created.id);
    return toDocumentDto(created);
  } catch (err) {
    await storage.delete(storageKey); // don't leave an orphaned file behind
    throw err;
  }
}

export async function updateDocument(userId: string, id: string, input: UpdateDocumentInput) {
  const existing = await findOwnDocument(userId, id);
  await assertOwnsLinks(userId, input.collectionId, input.tagIds);

  const data = commonUpdateData(input, existing.archivedAt);
  const updated = await prisma.resource.update({ where: { id, userId }, data, include: documentInclude });
  await recordActivity(userId, updateAction(input), id, { type: "DOCUMENT", title: updated.title });
  scheduleIndex(id);
  return toDocumentDto(updated);
}

export async function openDocumentFile(userId: string, id: string) {
  const doc = await findOwnDocument(userId, id);
  if (!doc.document) throw HttpError.notFound("Document not found");
  return {
    stream: storage.stream(doc.document.storageKey),
    fileName: doc.document.originalName,
    mimeType: doc.document.mimeType,
    sizeBytes: doc.document.sizeBytes,
  };
}

export async function deleteDocument(userId: string, id: string) {
  const existing = await findOwnDocument(userId, id);
  await prisma.resource.delete({ where: { id, userId } });
  if (existing.document) await storage.delete(existing.document.storageKey);
  await recordActivity(userId, "DELETED", null, { type: "DOCUMENT", title: existing.title });
}
