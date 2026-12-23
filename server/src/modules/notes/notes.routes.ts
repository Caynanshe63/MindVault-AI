import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { idParamsSchema } from "../../lib/validation.js";
import { createNoteSchema, listNotesQuerySchema, updateNoteSchema } from "./notes.schemas.js";
import { createNote, deleteNote, getNote, listNotes, updateNote } from "./notes.service.js";

export const notesRouter = Router();

notesRouter.use(requireAuth);

notesRouter.get("/", async (req, res) => {
  const query = listNotesQuerySchema.parse(req.query);
  res.json(await listNotes(getAuthUser(req).id, query));
});

notesRouter.get("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.json({ note: await getNote(getAuthUser(req).id, id) });
});

notesRouter.post("/", async (req, res) => {
  const input = createNoteSchema.parse(req.body);
  res.status(201).json({ note: await createNote(getAuthUser(req).id, input) });
});

notesRouter.patch("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const input = updateNoteSchema.parse(req.body);
  res.json({ note: await updateNote(getAuthUser(req).id, id, input) });
});

notesRouter.delete("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  await deleteNote(getAuthUser(req).id, id);
  res.status(204).end();
});
