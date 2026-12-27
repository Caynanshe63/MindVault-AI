import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { getInsights, insightsQuerySchema, rediscover, rediscoverQuerySchema, safeTimeZone } from "./insights.service.js";

export const insightsRouter = Router();

insightsRouter.use(requireAuth);

insightsRouter.get("/", async (req, res) => {
  const { tz } = insightsQuerySchema.parse(req.query);
  res.json(await getInsights(getAuthUser(req).id, safeTimeZone(tz)));
});

insightsRouter.get("/rediscover", async (req, res) => {
  const { tz, shuffle } = rediscoverQuerySchema.parse(req.query);
  res.json(await rediscover(getAuthUser(req).id, safeTimeZone(tz), shuffle));
});
