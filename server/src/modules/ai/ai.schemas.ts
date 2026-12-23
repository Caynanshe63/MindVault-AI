import { z } from "zod";

export const chatSchema = z.object({
  message: z.string().trim().min(1, "Ask a question").max(4000, "Keep questions under 4000 characters"),
  conversationId: z.string().min(1).max(64).optional(),
  /** Limits retrieval to one collection; null or absent searches everything. */
  collectionId: z.string().min(1).max(64).nullish(),
});
export type ChatInput = z.infer<typeof chatSchema>;

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
});

export const semanticSearchSchema = z.object({
  q: z.string().trim().min(2, "Search for at least 2 characters").max(500),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});
