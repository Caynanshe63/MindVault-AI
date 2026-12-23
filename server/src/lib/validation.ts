import { z } from "zod";

export const COLORS = ["violet", "blue", "amber", "emerald", "rose", "cyan"] as const;
export const colorSchema = z.enum(COLORS);

export const idParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

/** Prisma unique-constraint violation (e.g. a concurrent duplicate insert). */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === "P2002";
}
