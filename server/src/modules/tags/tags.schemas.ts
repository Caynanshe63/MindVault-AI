import { z } from "zod";
import { colorSchema } from "../../lib/validation.js";

const name = z
  .string()
  .trim()
  .transform((v) => v.replace(/^#+/, "").trim()) // "#react" and "react" are the same tag
  .pipe(z.string().min(1, "Name is required").max(40, "Name is too long"));

export const createTagSchema = z.object({
  name,
  color: colorSchema.default("violet"),
});

export const updateTagSchema = z
  .object({
    name: name.optional(),
    color: colorSchema.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to update");

export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
