import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { paginate } from "../resources/resource.shared.js";

export const activityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

const activityInclude = {
  resource: { select: { id: true, type: true, title: true, archivedAt: true } },
} satisfies Prisma.ActivityInclude;
type ActivityRecord = Prisma.ActivityGetPayload<{ include: typeof activityInclude }>;

/** Uses the live resource when it still exists, else the title/type saved when the activity happened. */
export function toActivityDto(a: ActivityRecord) {
  const meta = (a.metadata ?? {}) as { type?: string; title?: string };
  return {
    id: a.id,
    action: a.action,
    createdAt: a.createdAt,
    resourceId: a.resource?.id ?? null,
    resourceType: a.resource?.type ?? meta.type ?? null,
    title: a.resource?.title ?? meta.title ?? "Untitled",
    archived: a.resource?.archivedAt != null,
  };
}

export async function listActivity(userId: string, page: number, pageSize: number) {
  const where = { userId };
  const [rows, total] = await prisma.$transaction([
    prisma.activity.findMany({
      where,
      include: activityInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.activity.count({ where }),
  ]);
  return { activity: rows.map(toActivityDto), pagination: paginate(page, pageSize, total) };
}

export async function recentActivity(userId: string, take: number) {
  const rows = await prisma.activity.findMany({
    where: { userId },
    include: activityInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });
  return rows.map(toActivityDto);
}
