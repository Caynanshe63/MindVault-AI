import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ApiError, api } from "../../lib/api";
import type { LoginValues, RegisterValues } from "./auth.schemas";

export type User = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  plan: "FREE" | "PRO";
  role: "USER" | "ADMIN";
  createdAt: string;
};

type UserResponse = { user: User };

export const authKeys = {
  me: ["auth", "me"] as const,
};

/** The signed-in user, or `null` when logged out. */
export function useCurrentUser() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: async () => {
      try {
        const { user } = await api<UserResponse>("/auth/me");
        return user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: LoginValues) => api<UserResponse>("/auth/login", { method: "POST", body: values }),
    onSuccess: ({ user }) => queryClient.setQueryData(authKeys.me, user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, email, password }: RegisterValues) =>
      api<UserResponse>("/auth/register", { method: "POST", body: { name, email, password } }),
    onSuccess: ({ user }) => queryClient.setQueryData(authKeys.me, user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSettled: () => {
      // Drop every cached query so the next user never sees the previous user's data.
      queryClient.clear();
      queryClient.setQueryData(authKeys.me, null);
      navigate("/login", { replace: true });
    },
  });
}
