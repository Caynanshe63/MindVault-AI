import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { ResourceKind } from "../library/library.api";

export type AiSource = {
  index: number;
  chunkId: string;
  resourceId: string;
  resourceType: ResourceKind;
  title: string;
  pageNumber: number | null;
  url: string | null;
  snippet: string;
};

export type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  sources: AiSource[];
  createdAt: string;
};

export type ConversationSummary = { id: string; title: string; createdAt: string; updatedAt: string; messageCount: number };
export type Conversation = { id: string; title: string; updatedAt: string; messages: ChatMessage[] };

export type AiStatus = {
  configured: boolean;
  provider: string | null;
  model: string | null;
  usage: { used: number; limit: number };
  index: { total: number; indexed: number };
};

export type SemanticResult = {
  resourceId: string;
  resourceType: ResourceKind;
  title: string;
  pageNumber: number | null;
  url: string | null;
  snippet: string;
  score: number;
};

export type AiSummary = { summary: string | null; summarizedAt: string | null };

export const aiKeys = {
  status: ["ai", "status"] as const,
  conversations: ["ai", "conversations"] as const,
  conversation: (id: string) => ["ai", "conversations", id] as const,
  summary: (resourceId: string) => ["ai", "summary", resourceId] as const,
  search: (q: string) => ["ai", "search", q] as const,
};

export function useAiStatus() {
  return useQuery({
    queryKey: aiKeys.status,
    queryFn: () => api<AiStatus>("/ai/status"),
    staleTime: 30_000,
    // While items are still being embedded, poll so the progress banner clears by itself.
    refetchInterval: (query) => {
      const index = query.state.data?.index;
      return query.state.data?.configured && index && index.indexed < index.total ? 5_000 : false;
    },
  });
}

export function useConversations() {
  return useQuery({
    queryKey: aiKeys.conversations,
    queryFn: () => api<{ conversations: ConversationSummary[] }>("/ai/conversations").then((r) => r.conversations),
  });
}

export function useConversation(id: string | null) {
  return useQuery({
    queryKey: aiKeys.conversation(id ?? ""),
    queryFn: () => api<Conversation>(`/ai/conversations/${id}`),
    enabled: id !== null,
  });
}

type ChatResponse = {
  conversation: { id: string; title: string; updatedAt: string };
  messages: ChatMessage[];
  usage: { used: number; limit: number };
};

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { message: string; conversationId: string | null; collectionId: string | null }) =>
      api<ChatResponse>("/ai/chat", {
        method: "POST",
        body: {
          message: input.message,
          ...(input.conversationId && { conversationId: input.conversationId }),
          collectionId: input.collectionId,
        },
      }),
    onSuccess: (data) => {
      queryClient.setQueryData<Conversation>(aiKeys.conversation(data.conversation.id), (old) => ({
        ...data.conversation,
        messages: [...(old?.messages ?? []), ...data.messages],
      }));
      queryClient.setQueryData<AiStatus>(aiKeys.status, (old) => (old ? { ...old, usage: data.usage } : old));
      void queryClient.invalidateQueries({ queryKey: aiKeys.conversations });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/ai/conversations/${id}`, { method: "DELETE" }),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: aiKeys.conversation(id) });
      void queryClient.invalidateQueries({ queryKey: aiKeys.conversations });
    },
  });
}

export function useRenameConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      api(`/ai/conversations/${id}`, { method: "PATCH", body: { title } }),
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: aiKeys.conversations });
      void queryClient.invalidateQueries({ queryKey: aiKeys.conversation(id) });
    },
  });
}

export function useStartIndexing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ queued: number }>("/ai/index", { method: "POST" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: aiKeys.status }),
  });
}

export function useSummary(resourceId: string, enabled: boolean) {
  return useQuery({
    queryKey: aiKeys.summary(resourceId),
    queryFn: () => api<AiSummary>(`/ai/summaries/${resourceId}`),
    enabled,
  });
}

export function useSummarize(resourceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<AiSummary>(`/ai/summaries/${resourceId}`, { method: "POST" }),
    onSuccess: (data) => {
      queryClient.setQueryData(aiKeys.summary(resourceId), data);
      void queryClient.invalidateQueries({ queryKey: aiKeys.status });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useSemanticSearch(q: string, enabled: boolean) {
  return useQuery({
    queryKey: aiKeys.search(q),
    queryFn: () => api<{ results: SemanticResult[] }>(`/ai/search?q=${encodeURIComponent(q)}`).then((r) => r.results),
    enabled: enabled && q.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
