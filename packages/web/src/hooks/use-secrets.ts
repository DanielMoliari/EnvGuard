import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Secret, SecretVersion } from "@/types";

export function useSecrets(environmentId: string) {
  return useQuery({
    queryKey: ["secrets", environmentId],
    queryFn: async () => {
      const { data } = await api.get<{ secrets: Secret[] }>(`/environments/${environmentId}/secrets`);
      return data.secrets;
    },
    enabled: !!environmentId,
  });
}

export function useSecretVersions(environmentId: string, secretId: string, enabled = false) {
  return useQuery({
    queryKey: ["secret-versions", environmentId, secretId],
    queryFn: async () => {
      const { data } = await api.get<{ versions: SecretVersion[] }>(
        `/environments/${environmentId}/secrets/${secretId}/versions`,
      );
      return data.versions;
    },
    enabled: enabled && !!environmentId && !!secretId,
  });
}

export function useCreateSecret(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { key: string; value: string }) =>
      api.post<Secret>(`/environments/${environmentId}/secrets`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["secrets", environmentId] }),
  });
}

export function useUpdateSecret(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { id: string; value: string }) =>
      api
        .put<Secret>(`/environments/${environmentId}/secrets/${payload.id}`, { value: payload.value })
        .then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["secrets", environmentId] }),
  });
}

export function useDeleteSecret(environmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (secretId: string) =>
      api.delete(`/environments/${environmentId}/secrets/${secretId}`),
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
