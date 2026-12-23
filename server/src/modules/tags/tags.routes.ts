import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { idParamsSchema } from "../../lib/validation.js";
import { createTagSchema, updateTagSchema } from "./tags.schemas.js";
import { createTag, deleteTag, listTags, updateTag } from "./tags.service.js";

export const tagsRouter = Router();

tagsRouter.use(requireAuth);

tagsRouter.get("/", async (req, res) => {
  res.json({ tags: await listTags(getAuthUser(req).id) });
});

tagsRouter.post("/", async (req, res) => {
  const input = createTagSchema.parse(req.body);
  res.status(201).json({ tag: await createTag(getAuthUser(req).id, input) });
});

tagsRouter.patch("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const input = updateTagSchema.parse(req.body);
  res.json({ tag: await updateTag(getAuthUser(req).id, id, input) });
});

tagsRouter.delete("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  await deleteTag(getAuthUser(req).id, id);
  res.status(204).end();
});
