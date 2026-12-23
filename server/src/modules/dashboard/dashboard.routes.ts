import { Router } from "express";
import { getAuthUser, requireAuth } from "../../middleware/auth.js";
import { prisma } from "../../lib/prisma.js";
import { PLAN_LIMITS, startOfToday } from "../../lib/plans.js";
import { AI_REQUEST_KINDS } from "../ai/usage.js";
import { ownResources } from "../resources/resource.shared.js";
import { libraryInclude, toLibraryItem } from "../library/library.service.js";
import { recentActivity } from "../activity/activity.service.js";
import { storageUsage } from "../documents/documents.service.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

/** Everything the dashboard shows, in one round trip. */
dashboardRouter.get("/", async (req, res) => {
  const user = getAuthUser(req);
  const userId = user.id;
  const active = { ...ownResources(userId), archivedAt: null };
  const startOfDay = startOfToday();

  const [notes, documents, bookmarks, favorites, collections, tags, aiToday, recent, favoriteItems, topCollections] =
    await prisma.$transaction([
      prisma.resource.count({ where: { ...active, type: "NOTE" } }),
      prisma.resource.count({ where: { ...active, type: "DOCUMENT" } }),
      prisma.resource.count({ where: { ...active, type: "BOOKMARK" } }),
      prisma.resource.count({ where: { ...active, isFavorite: true } }),
      prisma.collection.count({ where: { userId } }),
      prisma.tag.count({ where: { userId } }),
      prisma.usageRecord.count({
        where: { userId, kind: { in: AI_REQUEST_KINDS }, createdAt: { gte: startOfDay } },
      }),
      prisma.resource.findMany({ where: active, include: libraryInclude, orderBy: { updatedAt: "desc" }, take: 6 }),
      prisma.resource.findMany({
        where: { ...active, isFavorite: true },
        include: libraryInclude,
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
      prisma.collection.findMany({
        where: { userId },
        include: { _count: { select: { resources: { where: { archivedAt: null } } } } },
        orderBy: { resources: { _count: "desc" } },
        take: 4,
      }),
    ]);

  const limits = PLAN_LIMITS[user.plan];

  res.json({
    counts: { notes, documents, bookmarks, favorites, collections, tags },
    usage: {
      storageUsedBytes: await storageUsage(userId),
      storageLimitBytes: limits.storageBytes,
      aiRequestsToday: aiToday,
      aiRequestsPerDay: limits.aiRequestsPerDay,
    },
    recentItems: recent.map(toLibraryItem),
    favorites: favoriteItems.map(toLibraryItem),
    collections: topCollections.map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color ?? "violet",
      icon: c.icon ?? "book",
      resourceCount: c._count.resources,
    })),
    activity: await recentActivity(userId, 8),
  });
});
