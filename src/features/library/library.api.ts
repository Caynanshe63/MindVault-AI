import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { BaseResource } from "../resources/resource-api";
import type { Note } from "../notes/notes.api";

export type ResourceKind = "NOTE" | "DOCUMENT" | "BOOKMARK";

export type LibraryItem = BaseResource & {
  type: ResourceKind;
  snippet: string;
  url?: string;
  domain?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  pageCount?: number | null;
  status?: string;
};

export type LibraryParams = {
  type: "all" | "note" | "document" | "bookmark";
  search: string;
  collectionId: string;
  tagId: string;
  favorites: boolean;
  archived: boolean;
  sort: "updated" | "newest" | "oldest" | "title";
};

type LibraryPage = {
  items: LibraryItem[];
  pagination: { page: number; pageSize: number; total: number; hasMore: boolean };
  counts: { all: number; note: number; document: number; bookmark: number };
};

export function useLibrary(params: LibraryParams) {
  return useInfiniteQuery({
    queryKey: ["library", params],
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ page: String(pageParam), sort: params.sort, archived: String(params.archived) });
      if (params.type !== "all") qs.set("type", params.type);
      if (params.search) qs.set("search", params.search);
      if (params.collectionId) qs.set("collectionId", params.collectionId);
      if (params.tagId) qs.set("tagId", params.tagId);
      if (params.favorites) qs.set("favorites", "true");
      return api<LibraryPage>(`/library?${qs}`, { signal });
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

/** Full note (library items only carry a snippet). */
export function useNote(id: string | null) {
  return useQuery({
    queryKey: ["notes", "detail", id],
    queryFn: async () => (await api<{ note: Note }>(`/notes/${id}`)).note,
    enabled: !!id,
  });
}
