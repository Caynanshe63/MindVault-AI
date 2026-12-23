import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import {
  invalidateResources,
  useDeleteResource,
  useResourceList,
  useUpdateResource,
  type BaseResource,
  type ListParams,
} from "../resources/resource-api";

export type Bookmark = BaseResource & { url: string; domain: string };
export type BookmarkStats = { total: number; favorites: number; archived: number; websites: number };

export type BookmarkInput = {
  url: string;
  title: string | null;
  description: string | null;
  collectionId: string | null;
  tagIds: string[];
};

export function useBookmarks(params: ListParams) {
  return useResourceList<"bookmarks", Bookmark, BookmarkStats>("bookmarks", "bookmarks", params);
}

export function useCreateBookmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BookmarkInput) => api<{ bookmark: Bookmark }>("/bookmarks", { method: "POST", body: input }),
    onSuccess: () => invalidateResources(queryClient),
  });
}

export const useUpdateBookmark = () => useUpdateResource<Partial<BookmarkInput>>("bookmarks", "bookmarks");
export const useDeleteBookmark = () => useDeleteResource("bookmarks");
