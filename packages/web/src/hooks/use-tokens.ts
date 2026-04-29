import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PersonalAccessToken } from "@/types";

export function useTokens() {
  return useQuery({
    queryKey: ["tokens"],
    queryFn: () => api.get<PersonalAccessToken[]>("/tokens").then((r) => r.data),
  });
}

export function useCreateToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name: string; expiresAt?: string }) =>
      api.post<{ token: PersonalAccessToken; rawToken: string }>("/tokens", payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tokens"] }),
  });
}

export function useRevokeToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tokenId: string) => api.delete(`/tokens/${tokenId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tokens"] }),
  });
}
