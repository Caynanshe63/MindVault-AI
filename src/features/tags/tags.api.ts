import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { Color } from "../../lib/colors";

export type Tag = {
  id: string;
  name: string;
  color: Color;
  resourceCount: number;
  createdAt: string;
};

export type TagInput = { name: string; color: Color };

export const tagKeys = { all: ["tags"] as const };

export function useTags() {
  return useQuery({
    queryKey: tagKeys.all,
    queryFn: async () => (await api<{ tags: Tag[] }>("/tags")).tags,
  });
}

/** Tags and notes reference each other (counts, chips), so refresh both. */
function useInvalidate() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: tagKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["notes"] }),
    ]);
}

export function useCreateTag() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: TagInput) => api<{ tag: Tag }>("/tags", { method: "POST", body: input }),
    onSuccess: invalidate,
  });
}

export function useUpdateTag() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<TagInput> }) =>
      api<{ tag: Tag }>(`/tags/${id}`, { method: "PATCH", body: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteTag() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/tags/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}
