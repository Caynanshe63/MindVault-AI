import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import {
  invalidateResources,
  useDeleteResource,
  useResourceList,
  useUpdateResource,
  type BaseResource,
  type ListParams,
} from "../resources/resource-api";

export type DocumentItem = BaseResource & {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number | null;
  status: "UPLOADED" | "PROCESSING" | "READY" | "FAILED";
  errorMessage: string | null;
};

export type DocumentDetail = DocumentItem & { textPreview: string; textLength: number };

export type DocumentStats = {
  total: number;
  favorites: number;
  storageUsedBytes: number;
  storageLimitBytes: number;
  maxFileBytes: number;
};

export type DocumentPatch = {
  title?: string;
  description?: string | null;
  collectionId?: string | null;
  tagIds?: string[];
};

export const ACCEPTED_FILES = ".pdf,.txt,.md,application/pdf,text/plain,text/markdown";

export function useDocuments(params: ListParams) {
  return useResourceList<"documents", DocumentItem, DocumentStats>("documents", "documents", params);
}

export function useDocument(id: string | null) {
  return useQuery({
    queryKey: ["documents", "detail", id],
    queryFn: async () => (await api<{ document: DocumentDetail }>(`/documents/${id}`)).document,
    enabled: !!id,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { file: File; title: string; collectionId: string; tagIds: string[] }) => {
      const form = new FormData();
      form.append("file", input.file);
      if (input.title) form.append("title", input.title);
      if (input.collectionId) form.append("collectionId", input.collectionId);
      if (input.tagIds.length) form.append("tagIds", input.tagIds.join(","));
      return api<{ document: DocumentItem }>("/documents", { method: "POST", body: form });
    },
    onSuccess: () => invalidateResources(queryClient),
  });
}

export const useUpdateDocument = () => useUpdateResource<DocumentPatch>("documents", "documents");
export const useDeleteDocument = () => useDeleteResource("documents");

export const downloadUrl = (id: string) => `/api/documents/${id}/download`;
