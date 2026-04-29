import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ShareLink } from "@/types";

export function useShareLinks(environmentId: string) {
  return useQuery({
    queryKey: ["share-links", environmentId],
    queryFn: () => api.get<ShareLink[]>(`/environments/${environmentId}/share`).then((r) => r.data),
    enabled: !!environmentId,
  });
}

export function useCreateShareLink(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { pin?: string; expiresAt?: string; maxAccesses?: number }) =>
      api.post<{ link: ShareLink; url: string }>(`/environments/${environmentId}/share`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["share-links", environmentId] }),
  });
}

export function useRevokeShareLink(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => api.delete(`/share/${linkId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["share-links", environmentId] }),
  });
}
