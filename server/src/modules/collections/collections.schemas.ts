import { z } from "zod";
import { colorSchema } from "../../lib/validation.js";

export const COLLECTION_ICONS = ["book", "code", "idea", "work"] as const;

const name = z.string().trim().min(1, "Name is required").max(60, "Name is too long");
const description = z
  .string()
  .trim()
  .max(300, "Description is too long")
  .transform((v) => (v === "" ? null : v))
  .nullable();

export const createCollectionSchema = z.object({
  name,
  description: description.optional(),
  color: colorSchema.default("violet"),
  icon: z.enum(COLLECTION_ICONS).default("book"),
});

export const updateCollectionSchema = z
  .object({
    name: name.optional(),
    description: description.optional(),
    color: colorSchema.optional(),
    icon: z.enum(COLLECTION_ICONS).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to update");

export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;
