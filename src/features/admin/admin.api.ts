import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";

export type AdminStats = {
  users: { total: number; admins: number; disabled: number; newThisWeek: number; activeThisWeek: number };
  content: { notes: number; documents: number; bookmarks: number };
  storageBytes: number;
  aiRequestsToday: number;
  signups: { day: string; count: number }[];
};

export type AdminUser = {
  id: string;
  name: string | null;
  email: string;
  role: "USER" | "ADMIN";
  plan: "FREE" | "PRO";
  disabledAt: string | null;
  createdAt: string;
  lastActiveAt: string | null;
  items: number;
  storageBytes: number;
  aiRequestsToday: number;
};

export type AdminUserDetail = AdminUser & {
  counts: { notes: number; documents: number; bookmarks: number; collections: number; tags: number; conversations: number };
  activeSessions: number;
  recentActivity: { id: string; action: string; createdAt: string; resourceType: "NOTE" | "DOCUMENT" | "BOOKMARK" | null }[];
};

export type UserStatus = "all" | "active" | "disabled" | "admin";
type UsersPage = { users: AdminUser[]; pagination: { page: number; pageSize: number; total: number; hasMore: boolean } };

export function useAdminStats() {
  return useQuery({ queryKey: ["admin", "stats"], queryFn: () => api<AdminStats>("/admin/stats") });
}

export function useAdminUsers(params: { q: string; status: UserStatus; page: number }) {
  return useQuery({
    queryKey: ["admin", "users", params],
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams({ status: params.status, page: String(params.page), pageSize: "20" });
      if (params.q) qs.set("q", params.q);
      return api<UsersPage>(`/admin/users?${qs}`, { signal });
    },
    placeholderData: keepPreviousData,
  });
}

export function useAdminUser(id: string | null) {
  return useQuery({
    queryKey: ["admin", "user", id],
    queryFn: () => api<{ user: AdminUserDetail }>(`/admin/users/${id}`).then((r) => r.user),
    enabled: id !== null,
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; disabled?: boolean; plan?: "FREE" | "PRO"; role?: "USER" | "ADMIN" }) =>
      api<{ user: AdminUserDetail }>(`/admin/users/${id}`, { method: "PATCH", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/admin/users/${id}`, { method: "DELETE" }),
    onSuccess: (_data, id) => {
      // Drop the deleted user's detail instead of refetching it into a 404.
      qc.removeQueries({ queryKey: ["admin", "user", id] });
      void qc.invalidateQueries({ queryKey: ["admin", "users"] });
      void qc.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
  });
}
