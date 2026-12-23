import { z } from "zod";
import {
  collectionIdField,
  listQueryBase,
  optionalText,
  resourceFlags,
  tagIdsField,
} from "../resources/resource.shared.js";

/** Multipart fields arrive as strings: "" means none, tagIds is comma-separated. */
export const uploadFieldsSchema = z.object({
  title: optionalText(200, "Title").optional(),
  description: optionalText(1000, "Description").optional(),
  collectionId: z
    .string()
    .max(64)
    .transform((v) => v || null)
    .optional(),
  tagIds: z
    .string()
    .max(2000)
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean))
    .pipe(tagIdsField)
    .optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200, "Title is too long").optional(),
    description: optionalText(1000, "Description").optional(),
    collectionId: collectionIdField.optional(),
    tagIds: tagIdsField.optional(),
    ...resourceFlags,
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to update");

export const listDocumentsQuerySchema = listQueryBase.extend({
  kind: z.enum(["pdf", "text"]).optional(),
});

export type UploadFields = z.infer<typeof uploadFieldsSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;
