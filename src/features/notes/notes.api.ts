import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api";
import { invalidateResources } from "../resources/resource-api";

export type NoteLabel = { id: string; name: string; color: string };

export type Note = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  collection: NoteLabel | null;
  tags: NoteLabel[];
  isPinned: boolean;
  isFavorite: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NoteFilter = "all" | "pinned" | "favorites" | "archived";

export type NoteStats = { total: number; pinned: number; favorites: number; archived: number };

type NotesPage = {
  notes: Note[];
  pagination: { page: number; pageSize: number; total: number; hasMore: boolean };
  stats: NoteStats;
};

export type NoteInput = {
  title: string;
  content: string;
  category: string | null;
  collectionId: string | null;
  tagIds: string[];
};

export type NoteListParams = {
  search: string;
  filter: NoteFilter;
  collectionId: string | null;
  tagId: string | null;
};
export type NotePatch = Partial<NoteInput> & {
  isPinned?: boolean;
  isFavorite?: boolean;
  archived?: boolean;
};

export const noteKeys = {
  all: ["notes"] as const,
  lists: () => [...noteKeys.all, "list"] as const,
  list: (params: NoteListParams) => [...noteKeys.lists(), params] as const,
};

export function useNotes(params: NoteListParams) {
  return useInfiniteQuery({
    queryKey: noteKeys.list(params),
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ filter: params.filter, page: String(pageParam) });
      if (params.search) qs.set("search", params.search);
      if (params.collectionId) qs.set("collectionId", params.collectionId);
      if (params.tagId) qs.set("tagId", params.tagId);
      return api<NotesPage>(`/notes?${qs}`, { signal });
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
    placeholderData: keepPreviousData, // keep showing results while a new search loads
  });
}

/** Applies a change to a note in every cached list, so toggles feel instant. */
function patchNoteInLists(queryClient: QueryClient, id: string, patch: Partial<Note>) {
  queryClient.setQueriesData<InfiniteData<NotesPage>>({ queryKey: noteKeys.lists() }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            notes: page.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
          })),
        }
      : data,
  );
}

/** A note change also moves library, dashboard, collection and tag counts. */
function useInvalidateNotes() {
  const queryClient = useQueryClient();
  return () => invalidateResources(queryClient);
}

export function useCreateNote() {
  const invalidate = useInvalidateNotes();
  return useMutation({
    mutationFn: (input: NoteInput) => api<{ note: Note }>("/notes", { method: "POST", body: input }),
    onSuccess: invalidate,
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateNotes();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: NotePatch }) =>
      api<{ note: Note }>(`/notes/${id}`, { method: "PATCH", body: patch }),

    // Optimistic update for quick toggles (pin / favorite); rolled back on error.
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: noteKeys.lists() });
      const snapshot = queryClient.getQueriesData<InfiniteData<NotesPage>>({ queryKey: noteKeys.lists() });

      const optimistic: Partial<Note> = {};
      if (patch.isPinned !== undefined) optimistic.isPinned = patch.isPinned;
      if (patch.isFavorite !== undefined) optimistic.isFavorite = patch.isFavorite;
      patchNoteInLists(queryClient, id, optimistic);

      return { snapshot };
    },
    onError: (_err, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: invalidate, // refresh order, filters and stats from the server
  });
}

export function useDeleteNote() {
  const invalidate = useInvalidateNotes();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/notes/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}
