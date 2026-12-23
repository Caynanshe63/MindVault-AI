import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { LibraryItem, ResourceKind } from "../library/library.api";
import type { CollectionIcon } from "../collections/collections.api";

export type ActivityItem = {
  id: string;
  action: "CREATED" | "UPDATED" | "DELETED" | "ARCHIVED" | "RESTORED" | "VIEWED" | "FAVORITED" | "UPLOADED" | "ASKED_AI";
  createdAt: string;
  resourceId: string | null;
  resourceType: ResourceKind | null;
  title: string;
  archived: boolean;
};

export type DashboardData = {
  counts: { notes: number; documents: number; bookmarks: number; favorites: number; collections: number; tags: number };
  usage: { storageUsedBytes: number; storageLimitBytes: number; aiRequestsToday: number; aiRequestsPerDay: number };
  recentItems: LibraryItem[];
  favorites: LibraryItem[];
  collections: { id: string; name: string; color: string; icon: CollectionIcon; resourceCount: number }[];
  activity: ActivityItem[];
};

export function useDashboard() {
  return useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardData>("/dashboard") });
}

type ActivityPage = { activity: ActivityItem[]; pagination: { page: number; hasMore: boolean; total: number } };

export function useActivity() {
  return useInfiniteQuery({
    queryKey: ["activity"],
    queryFn: ({ pageParam, signal }) => api<ActivityPage>(`/activity?page=${pageParam}`, { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

export const actionLabels: Record<ActivityItem["action"], string> = {
  CREATED: "Created",
  UPDATED: "Updated",
  DELETED: "Deleted",
  ARCHIVED: "Archived",
  RESTORED: "Restored",
  VIEWED: "Viewed",
  FAVORITED: "Favorited",
  UPLOADED: "Uploaded",
  ASKED_AI: "Asked AI about",
};
