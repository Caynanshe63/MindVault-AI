import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { startOfToday } from "../../lib/plans.js";
import { storage } from "../../lib/storage.js";
import { paginate } from "../resources/resource.shared.js";
import { AI_REQUEST_KINDS } from "../ai/usage.js";
import type { AuthUser } from "../auth/auth.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export const listUsersSchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.enum(["all", "active", "disabled", "admin"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const updateUserSchema = z
  .object({
    disabled: z.boolean().optional(),
    plan: z.enum(["FREE", "PRO"]).optional(),
    role: z.enum(["USER", "ADMIN"]).optional(),
  })
  .refine((v) => v.disabled !== undefined || v.plan !== undefined || v.role !== undefined, "Nothing to change");

export const userIdSchema = z.object({ id: z.string().min(1).max(64) });

function audit(admin: AuthUser, action: string, targetId: string) {
  console.info(`[admin] ${admin.id} ${action} user=${targetId}`);
}

export async function adminStats() {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY_MS);
  const monthAgo = new Date(now - 30 * DAY_MS);

  const [total, admins, disabled, newThisWeek, activeRows, byType, storageAgg, aiToday, signupRows] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.user.count({ where: { disabledAt: { not: null } } }),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.session.findMany({ where: { lastUsedAt: { gte: weekAgo } }, distinct: ["userId"], select: { userId: true } }),
    prisma.resource.groupBy({ by: ["type"], where: { archivedAt: null }, _count: { _all: true } }),
    prisma.document.aggregate({ _sum: { sizeBytes: true } }),
    prisma.usageRecord.count({ where: { kind: { in: AI_REQUEST_KINDS }, createdAt: { gte: startOfToday() } } }),
    prisma.$queryRaw<{ day: string; count: number }[]>`
      SELECT to_char("createdAt", 'YYYY-MM-DD') AS "day", count(*)::int AS "count"
      FROM "User" WHERE "createdAt" >= ${monthAgo} GROUP BY 1 ORDER BY 1`,
  ]);

  const count = (type: string) => byType.find((t) => t.type === type)?._count._all ?? 0;
  return {
    users: { total, admins, disabled, newThisWeek, activeThisWeek: activeRows.length },
    content: { notes: count("NOTE"), documents: count("DOCUMENT"), bookmarks: count("BOOKMARK") },
    storageBytes: storageAgg._sum.sizeBytes ?? 0,
    aiRequestsToday: aiToday,
    signups: signupRows,
  };
}

const userInclude = {
  subscription: { select: { plan: true } },
  sessions: { select: { lastUsedAt: true }, orderBy: { lastUsedAt: "desc" }, take: 1 },
  _count: { select: { resources: true } },
} satisfies Prisma.UserInclude;
type UserRecord = Prisma.UserGetPayload<{ include: typeof userInclude }>;

/** Per-user figures that need aggregation, for a page of users in two queries. */
async function usageFor(ids: string[]) {
  if (ids.length === 0) return { storage: new Map<string, number>(), ai: new Map<string, number>() };
  const [storageRows, aiRows] = await Promise.all([
    prisma.$queryRaw<{ userId: string; bytes: number }[]>`
      SELECT r."userId", COALESCE(sum(d."sizeBytes"), 0)::bigint::float8 AS "bytes"
      FROM "Document" d JOIN "Resource" r ON r."id" = d."resourceId"
      WHERE r."userId" = ANY(${ids}) GROUP BY r."userId"`,
    prisma.usageRecord.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, kind: { in: AI_REQUEST_KINDS }, createdAt: { gte: startOfToday() } },
      _count: { _all: true },
    }),
  ]);
  return {
    storage: new Map(storageRows.map((r) => [r.userId, Number(r.bytes)])),
    ai: new Map(aiRows.map((r) => [r.userId, r._count._all])),
  };
}

function toAdminUser(u: UserRecord, usage: Awaited<ReturnType<typeof usageFor>>) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    plan: u.subscription?.plan ?? "FREE",
    disabledAt: u.disabledAt,
    createdAt: u.createdAt,
    lastActiveAt: u.sessions[0]?.lastUsedAt ?? null,
    items: u._count.resources,
    storageBytes: usage.storage.get(u.id) ?? 0,
    aiRequestsToday: usage.ai.get(u.id) ?? 0,
  };
}

export async function listUsers(query: z.infer<typeof listUsersSchema>) {
  const where: Prisma.UserWhereInput = {};
  if (query.q) {
    where.OR = [
      { email: { contains: query.q, mode: "insensitive" } },
      { name: { contains: query.q, mode: "insensitive" } },
    ];
  }
  if (query.status === "active") where.disabledAt = null;
  if (query.status === "disabled") where.disabledAt = { not: null };
  if (query.status === "admin") where.role = "ADMIN";

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: userInclude,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  const usage = await usageFor(users.map((u) => u.id));
  return { users: users.map((u) => toAdminUser(u, usage)), pagination: paginate(query.page, query.pageSize, total) };
}

/**
 * Account details for support: counts and activity *kinds* only. Admins never see the
 * content of anyone's notes, documents or chats.
 */
export async function getUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, include: userInclude });
  if (!user) throw HttpError.notFound("User not found");

  const [usage, byType, collections, tags, conversations, sessions, activity] = await Promise.all([
    usageFor([id]),
    prisma.resource.groupBy({ by: ["type"], where: { userId: id }, _count: { _all: true } }),
    prisma.collection.count({ where: { userId: id } }),
    prisma.tag.count({ where: { userId: id } }),
    prisma.conversation.count({ where: { userId: id } }),
    prisma.session.count({ where: { userId: id, expiresAt: { gt: new Date() } } }),
    prisma.activity.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, action: true, createdAt: true, resource: { select: { type: true } } },
    }),
  ]);
  const count = (type: string) => byType.find((t) => t.type === type)?._count._all ?? 0;

  return {
    ...toAdminUser(user, usage),
    counts: { notes: count("NOTE"), documents: count("DOCUMENT"), bookmarks: count("BOOKMARK"), collections, tags, conversations },
    activeSessions: sessions,
    recentActivity: activity.map((a) => ({ id: a.id, action: a.action, createdAt: a.createdAt, resourceType: a.resource?.type ?? null })),
  };
}

/** Refuses changes that would leave nobody able to run the admin site. */
async function assertAnotherAdmin(targetId: string) {
  const others = await prisma.user.count({ where: { role: "ADMIN", disabledAt: null, id: { not: targetId } } });
  if (others === 0) throw HttpError.badRequest("At least one active admin must remain");
}

export async function updateUser(admin: AuthUser, id: string, input: z.infer<typeof updateUserSchema>) {
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
  if (!target) throw HttpError.notFound("User not found");
  if (id === admin.id && (input.disabled === true || input.role === "USER")) {
    throw HttpError.badRequest("You cannot disable your own account or remove your own admin role");
  }
  if (target.role === "ADMIN" && (input.disabled === true || input.role === "USER")) await assertAnotherAdmin(id);

  await prisma.$transaction(async (tx) => {
    const data: Prisma.UserUpdateInput = {};
    if (input.disabled !== undefined) data.disabledAt = input.disabled ? new Date() : null;
    if (input.role) data.role = input.role;
    if (Object.keys(data).length > 0) await tx.user.update({ where: { id }, data });
    if (input.disabled) await tx.session.deleteMany({ where: { userId: id } });
    if (input.plan) {
      await tx.subscription.upsert({
        where: { userId: id },
        update: { plan: input.plan },
        create: { userId: id, plan: input.plan },
      });
    }
  });

  audit(admin, `update ${JSON.stringify(input)}`, id);
  return getUser(id);
}

export async function deleteUser(admin: AuthUser, id: string) {
  if (id === admin.id) throw HttpError.badRequest("Delete your own account from Settings instead");
  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!target) throw HttpError.notFound("User not found");
  if (target.role === "ADMIN") await assertAnotherAdmin(id);

  const files = await prisma.document.findMany({ where: { resource: { userId: id } }, select: { storageKey: true } });
  await prisma.user.delete({ where: { id } });
  await Promise.allSettled(files.map((f) => storage.delete(f.storageKey)));
  audit(admin, "delete", id);
}
