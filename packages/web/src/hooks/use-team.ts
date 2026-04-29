import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { TeamMember, TeamRole } from "@/types";
import { useAuthStore } from "@/stores/auth.store";

export function useTeamMembers() {
  const { team } = useAuthStore();
  return useQuery({
    queryKey: ["team-members", team?.id],
    queryFn: async () => {
      const { data } = await api.get<{ members: TeamMember[] }>(`/teams/${team!.id}`);
      return data.members;
    },
    enabled: !!team?.id,
  });
}

export function useInviteMember() {
  const qc = useQueryClient();
  const { team } = useAuthStore();
  return useMutation({
    mutationFn: (payload: { email: string; role: TeamRole }) =>
      api.post(`/teams/${team!.id}/members`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["team-members"] }),
  });
}

export function useUpdateMemberRole() {
  const qc = useQueryClient();
  const { team } = useAuthStore();
  return useMutation({
    mutationFn: (payload: { userId: string; role: TeamRole }) =>
      api.patch(`/teams/${team!.id}/members/${payload.userId}`, { role: payload.role }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["team-members"] }),
  });
}

export function useRemoveMember() {
  const qc = useQueryClient();
  const { team } = useAuthStore();
  return useMutation({
    mutationFn: (userId: string) => api.delete(`/teams/${team!.id}/members/${userId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["team-members"] }),
  });
}
