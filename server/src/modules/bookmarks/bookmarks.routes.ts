import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { idParamsSchema } from "../../lib/validation.js";
import { createBookmarkSchema, listBookmarksQuerySchema, updateBookmarkSchema } from "./bookmarks.schemas.js";
import { createBookmark, deleteBookmark, listBookmarks, updateBookmark } from "./bookmarks.service.js";

export const bookmarksRouter = Router();

bookmarksRouter.use(requireAuth);

bookmarksRouter.get("/", async (req, res) => {
  const query = listBookmarksQuerySchema.parse(req.query);
  res.json(await listBookmarks(getAuthUser(req).id, query));
});

bookmarksRouter.post("/", async (req, res) => {
  const input = createBookmarkSchema.parse(req.body);
  res.status(201).json({ bookmark: await createBookmark(getAuthUser(req).id, input) });
});

bookmarksRouter.patch("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const input = updateBookmarkSchema.parse(req.body);
  res.json({ bookmark: await updateBookmark(getAuthUser(req).id, id, input) });
});

bookmarksRouter.delete("/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  await deleteBookmark(getAuthUser(req).id, id);
  res.status(204).end();
});
