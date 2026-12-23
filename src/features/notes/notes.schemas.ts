import { z } from "zod";

// Mirrors server/src/modules/notes/notes.schemas.ts — the server remains the source of truth.
export const noteFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  category: z.string().trim().max(50, "Category is too long"),
  content: z.string().max(100_000, "Note is too long (max 100,000 characters)"),
  collectionId: z.string(), // "" means no collection
  tagIds: z.array(z.string()).max(20, "A note can have at most 20 tags"),
});

export type NoteFormValues = z.infer<typeof noteFormSchema>;
