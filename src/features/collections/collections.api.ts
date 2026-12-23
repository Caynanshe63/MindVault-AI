import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { Color } from "../../lib/colors";

export const COLLECTION_ICONS = ["book", "code", "idea", "work"] as const;
export type CollectionIcon = (typeof COLLECTION_ICONS)[number];

export type Collection = {
  id: string;
  name: string;
  description: string | null;
  color: Color;
  icon: CollectionIcon;
  resourceCount: number;
  createdAt: string;
  updatedAt: string;
};

export type CollectionInput = {
  name: string;
  description: string | null;
  color: Color;
  icon: CollectionIcon;
};

export const collectionKeys = { all: ["collections"] as const };

export function useCollections() {
  return useQuery({
    queryKey: collectionKeys.all,
    queryFn: async () => (await api<{ collections: Collection[] }>("/collections")).collections,
  });
}

/** Collections and notes reference each other (counts, labels), so refresh both. */
function useInvalidate() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: collectionKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["notes"] }),
    ]);
}

export function useCreateCollection() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CollectionInput) =>
      api<{ collection: Collection }>("/collections", { method: "POST", body: input }),
    onSuccess: invalidate,
  });
}

export function useUpdateCollection() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CollectionInput> }) =>
      api<{ collection: Collection }>(`/collections/${id}`, { method: "PATCH", body: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteCollection() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/collections/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}
