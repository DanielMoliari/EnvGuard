import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Project } from "@/types";
import { useAuthStore } from "@/stores/auth.store";

export function useProjects() {
  const { team } = useAuthStore();
  return useQuery({
    queryKey: ["projects", team?.id],
    queryFn: async () => {
      const { data } = await api.get<Project[]>(`/teams/${team!.id}/projects`);
      return data;
    },
    enabled: !!team?.id,
  });
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const { data } = await api.get<Project & { environments: import("@/types").Environment[] }>(`/projects/${projectId}`);
      return data;
    },
    enabled: !!projectId,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  const { team } = useAuthStore();
  return useMutation({
    mutationFn: (payload: { name: string }) =>
      api.post<Project>(`/teams/${team!.id}/projects`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) => api.delete(`/projects/${projectId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}
