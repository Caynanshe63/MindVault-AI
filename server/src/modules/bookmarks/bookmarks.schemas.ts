import { z } from "zod";
import {
  collectionIdField,
  listQueryBase,
  optionalText,
  resourceFlags,
  tagIdsField,
} from "../resources/resource.shared.js";

/** Only http(s) links: blocks javascript:, data: and file: URLs from ever being rendered as links. */
const url = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(2048, "URL is too long")
  .transform((v) => (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`)) // allow "example.com"
  .pipe(
    z.url({ protocol: /^https?$/, hostname: z.regexes.domain, message: "Enter a valid web address (http or https)" }),
  );

const title = optionalText(200, "Title");
const description = optionalText(1000, "Description");

export const createBookmarkSchema = z.object({
  url,
  title: title.optional(),
  description: description.optional(),
  collectionId: collectionIdField.optional(),
  tagIds: tagIdsField.default([]),
});

export const updateBookmarkSchema = z
  .object({
    url: url.optional(),
    title: z.string().trim().min(1, "Title is required").max(200, "Title is too long").optional(),
    description: description.optional(),
    collectionId: collectionIdField.optional(),
    tagIds: tagIdsField.optional(),
    ...resourceFlags,
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to update");

export const listBookmarksQuerySchema = listQueryBase.extend({
  domain: z.string().trim().max(253).optional(),
});

export type CreateBookmarkInput = z.infer<typeof createBookmarkSchema>;
export type UpdateBookmarkInput = z.infer<typeof updateBookmarkSchema>;
export type ListBookmarksQuery = z.infer<typeof listBookmarksQuerySchema>;
