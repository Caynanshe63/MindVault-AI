import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api";

// Shared list + mutation hooks for bookmarks and documents (same shape as notes).

export type Label = { id: string; name: string; color: string };

export type BaseResource = {
  id: string;
  title: string;
  description: string | null;
  collection: Label | null;
  tags: Label[];
  isPinned: boolean;
  isFavorite: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ResourceFilter = "all" | "pinned" | "favorites" | "archived";

export type ResourceFlags = { isPinned?: boolean; isFavorite?: boolean; archived?: boolean };

export type Paged<K extends string, T, S> = {
  pagination: { page: number; pageSize: number; total: number; hasMore: boolean };
  stats: S;
} & Record<K, T[]>;

export type ListParams = {
  search: string;
  filter: ResourceFilter;
  collectionId: string | null;
  tagId: string | null;
  extra?: Record<string, string | undefined>;
};

/** Any change to a resource can move counts on every other page, so refresh them all. */
export function invalidateResources(queryClient: QueryClient) {
  return Promise.all(
    ["notes", "bookmarks", "documents", "library", "dashboard", "collections", "tags", "activity", "insights", "rediscover"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

export function useResourceList<K extends string, T, S>(resource: string, listKey: K, params: ListParams) {
  return useInfiniteQuery({
    queryKey: [resource, "list", params],
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ filter: params.filter, page: String(pageParam) });
      if (params.search) qs.set("search", params.search);
      if (params.collectionId) qs.set("collectionId", params.collectionId);
      if (params.tagId) qs.set("tagId", params.tagId);
      for (const [k, v] of Object.entries(params.extra ?? {})) if (v) qs.set(k, v);
      return api<Paged<K, T, S>>(`/${resource}?${qs}`, { signal });
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
    meta: { listKey },
  });
}

/** PATCH with an optimistic update for pin/favorite toggles, rolled back on error. */
export function useUpdateResource<P extends object>(resource: string, listKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: P & ResourceFlags }) =>
      api<Record<string, BaseResource>>(`/${resource}/${id}`, { method: "PATCH", body: patch }),
    onMutate: async ({ id, patch }) => {
      const key = [resource, "list"];
      await queryClient.cancelQueries({ queryKey: key });
      const snapshot = queryClient.getQueriesData<InfiniteData<Record<string, unknown>>>({ queryKey: key });

      const optimistic: Partial<BaseResource> = {};
      if (patch.isPinned !== undefined) optimistic.isPinned = patch.isPinned;
      if (patch.isFavorite !== undefined) optimistic.isFavorite = patch.isFavorite;

      queryClient.setQueriesData<InfiniteData<Record<string, unknown>>>({ queryKey: key }, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                [listKey]: (page[listKey] as BaseResource[]).map((r) => (r.id === id ? { ...r, ...optimistic } : r)),
              })),
            }
          : data,
      );
      return { snapshot };
    },
    onError: (_err, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => invalidateResources(queryClient),
  });
}

export function useDeleteResource(resource: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/${resource}/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidateResources(queryClient),
  });
}
