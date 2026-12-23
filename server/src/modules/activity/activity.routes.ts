import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { activityQuerySchema, listActivity } from "./activity.service.js";

export const activityRouter = Router();

activityRouter.use(requireAuth);

activityRouter.get("/", async (req, res) => {
  const { page, pageSize } = activityQuerySchema.parse(req.query);
  res.json(await listActivity(getAuthUser(req).id, page, pageSize));
});
