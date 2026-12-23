import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { libraryQuerySchema, listLibrary } from "./library.service.js";

export const libraryRouter = Router();

libraryRouter.use(requireAuth);

libraryRouter.get("/", async (req, res) => {
  const query = libraryQuerySchema.parse(req.query);
  res.json(await listLibrary(getAuthUser(req).id, query));
});
