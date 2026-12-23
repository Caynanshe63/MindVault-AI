import { z } from "zod";
import {
  collectionIdField,
  listQueryBase,
  optionalText,
  resourceFlags,
  tagIdsField,
} from "../resources/resource.shared.js";

const title = z.string().trim().min(1, "Title is required").max(200, "Title is too long");
const content = z.string().max(100_000, "Note is too long (max 100,000 characters)");
const category = optionalText(50, "Category");

export const createNoteSchema = z.object({
  title,
  content: content.default(""),
  category: category.optional(),
  collectionId: collectionIdField.optional(),
  tagIds: tagIdsField.default([]),
});

export const updateNoteSchema = z
  .object({
    title: title.optional(),
    content: content.optional(),
    category: category.optional(),
    collectionId: collectionIdField.optional(),
    tagIds: tagIdsField.optional(),
    ...resourceFlags,
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to update");

export const listNotesQuerySchema = listQueryBase;

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type ListNotesQuery = z.infer<typeof listNotesQuerySchema>;
