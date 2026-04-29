import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ShareLink } from "@/types";

export function useShareLinks(environmentId: string) {
  return useQuery({
    queryKey: ["share-links", environmentId],
    queryFn: () =>
      api
        .get<ShareLink[]>(`/share-links?environmentId=${environmentId}`)
        .then((r) => r.data),
    enabled: !!environmentId,
  });
}

export function useCreateShareLink(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { pin?: string; expiresAt?: string; maxAccesses?: number }) => {
      const expiresIn = payload.expiresAt
        ? Math.floor((new Date(payload.expiresAt).getTime() - Date.now()) / 1000)
        : 86400;
      return api
        .post<{ url: string; token: string; expiresAt: string }>("/share-links", {
          environmentId,
          expiresIn,
          pin: payload.pin || undefined,
          maxAccesses: payload.maxAccesses,
        })
        .then((r) => r.data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["share-links", environmentId] }),
  });
}

export function useRevokeShareLink(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => api.delete(`/share-links/${linkId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["share-links", environmentId] }),
  });
}
