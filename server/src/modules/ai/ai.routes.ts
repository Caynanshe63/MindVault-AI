import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { idParamsSchema } from "../../lib/validation.js";
import { chatSchema, renameConversationSchema, semanticSearchSchema } from "./ai.schemas.js";
import * as ai from "./ai.service.js";
import { backfillUser } from "./indexing.js";

export const aiRouter = Router();

aiRouter.use(requireAuth);

// Short-term burst protection on top of the daily plan limit (which lives in usage.ts).
const aiBurstLimit = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => getAuthUser(req).id,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: "TOO_MANY_REQUESTS", message: "Too many AI requests. Please wait a minute." } });
  },
});

aiRouter.get("/status", async (req, res) => {
  res.json(await ai.aiStatus(getAuthUser(req)));
});

/** Embeds any of the user's items that were saved before AI was switched on. */
aiRouter.post("/index", async (req, res) => {
  const queued = await backfillUser(getAuthUser(req).id);
  res.status(202).json({ queued });
});

aiRouter.post("/chat", aiBurstLimit, async (req, res) => {
  const input = chatSchema.parse(req.body);
  res.json(await ai.chat(getAuthUser(req), input));
});

aiRouter.get("/search", aiBurstLimit, async (req, res) => {
  const { q, limit } = semanticSearchSchema.parse(req.query);
  res.json({ results: await ai.semanticSearch(getAuthUser(req).id, q, limit) });
});

aiRouter.get("/summaries/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.json(await ai.getSummary(getAuthUser(req).id, id));
});

aiRouter.post("/summaries/:id", aiBurstLimit, async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.json(await ai.summarizeResource(getAuthUser(req), id));
});

aiRouter.get("/conversations", async (req, res) => {
  res.json({ conversations: await ai.listConversations(getAuthUser(req).id) });
});

aiRouter.get("/conversations/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.json(await ai.getConversation(getAuthUser(req).id, id));
});

aiRouter.patch("/conversations/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const { title } = renameConversationSchema.parse(req.body);
  res.json(await ai.renameConversation(getAuthUser(req).id, id, title));
});

aiRouter.delete("/conversations/:id", async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  await ai.deleteConversation(getAuthUser(req).id, id);
  res.status(204).end();
});
