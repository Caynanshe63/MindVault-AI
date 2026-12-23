import { Router } from "express";
import multer from "multer";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { HttpError } from "../../lib/http-error.js";
import { idParamsSchema } from "../../lib/validation.js";
import { MAX_UPLOAD_BYTES } from "../../lib/plans.js";
import { listDocumentsQuerySchema, updateDocumentSchema, uploadFieldsSchema } from "./documents.schemas.js";
import {
  deleteDocument,
  getDocument,
  listDocuments,
  openDocumentFile,
  updateDocument,
  uploadDocument,
} from "./documents.service.js";

export const documentsRouter = Router();

documentsRouter.use(requireAuth);

/** In-memory upload (we validate bytes before anything touches disk), one file, hard size cap. */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 10, fieldSize: 4096 },
});

documentsRouter.get("/", async (req, res) => {
  const query = listDocumentsQuerySchema.parse(req.query);
  const user = getAuthUser(req);
  res.json(await listDocuments(user.id, user.plan, query));
});

documentsRouter.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) throw HttpError.badRequest("Choose a file to upload");
  const fields = uploadFieldsSchema.parse(req.body ?? {});
  const user = getAuthUser(req);
  res.status(201).json({ document: await uploadDocument(user.id, user.plan, req.file, fields) });
});

documentsRouter.get("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.json({ document: await getDocument(getAuthUser(req).id, id) });
});

documentsRouter.get("/:id/download", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const file = await openDocumentFile(getAuthUser(req).id, id);

  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Content-Length", String(file.sizeBytes));
  // Always a download, never rendered inline by the browser; RFC 5987 encoding for non-ASCII names.
  const asciiName = file.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
  );
  res.setHeader("Cache-Control", "private, no-store");

  file.stream.on("error", () => {
    if (!res.headersSent) res.status(404).json({ error: { code: "NOT_FOUND", message: "File is missing" } });
    else res.destroy();
  });
  file.stream.pipe(res);
});

documentsRouter.patch("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const input = updateDocumentSchema.parse(req.body);
  res.json({ document: await updateDocument(getAuthUser(req).id, id, input) });
});

documentsRouter.delete("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  await deleteDocument(getAuthUser(req).id, id);
  res.status(204).end();
});
