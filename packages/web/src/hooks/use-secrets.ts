import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Secret, SecretVersion } from "@/types";

export function useSecrets(environmentId: string) {
  return useQuery({
    queryKey: ["secrets", environmentId],
    queryFn: async () => {
      const { data } = await api.get<Secret[]>(`/environments/${environmentId}/secrets`);
      return data;
    },
    enabled: !!environmentId,
  });
}

export function useSecretVersions(secretId: string, enabled = false) {
  return useQuery({
    queryKey: ["secret-versions", secretId],
    queryFn: async () => {
      const { data } = await api.get<SecretVersion[]>(`/secrets/${secretId}/versions`);
      return data;
    },
    enabled,
  });
}

export function useUpsertSecret(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { key: string; value: string }) =>
      api.put<Secret>(`/environments/${environmentId}/secrets/${payload.key}`, { value: payload.value }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["secrets", environmentId] }),
  });
}

export function useDeleteSecret(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (secretId: string) => api.delete(`/secrets/${secretId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["secrets", environmentId] }),
  });
}

export function useBulkImport(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (secrets: Array<{ key: string; value: string }>) =>
      api.post(`/environments/${environmentId}/secrets/bulk`, { secrets }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["secrets", environmentId] }),
  });
}
