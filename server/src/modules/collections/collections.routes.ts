import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { idParamsSchema } from "../../lib/validation.js";
import { createCollectionSchema, updateCollectionSchema } from "./collections.schemas.js";
import { createCollection, deleteCollection, listCollections, updateCollection } from "./collections.service.js";

export const collectionsRouter = Router();

collectionsRouter.use(requireAuth);

collectionsRouter.get("/", async (req, res) => {
  res.json({ collections: await listCollections(getAuthUser(req).id) });
});

collectionsRouter.post("/", async (req, res) => {
  const input = createCollectionSchema.parse(req.body);
  res.status(201).json({ collection: await createCollection(getAuthUser(req).id, input) });
});

collectionsRouter.patch("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const input = updateCollectionSchema.parse(req.body);
  res.json({ collection: await updateCollection(getAuthUser(req).id, id, input) });
});

collectionsRouter.delete("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  await deleteCollection(getAuthUser(req).id, id);
  res.status(204).end();
});
