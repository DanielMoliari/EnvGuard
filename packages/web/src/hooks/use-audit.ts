import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PaginatedResponse, AuditLog } from "@/types";
import { useAuthStore } from "@/stores/auth.store";

interface AuditFilters {
  page?: number;
  limit?: number;
  action?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export function useAuditLogs(filters: AuditFilters = {}) {
  const { team } = useAuthStore();
  return useQuery({
    queryKey: ["audit", team?.id, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.page) params.set("page", String(filters.page));
      if (filters.limit) params.set("limit", String(filters.limit));
      if (filters.action) params.set("action", filters.action);
      if (filters.userId) params.set("userId", filters.userId);
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);
      const { data } = await api.get<PaginatedResponse<AuditLog>>(
        `/teams/${team!.id}/audit-log?${params}`,
      );
      return data;
    },
    enabled: !!team?.id,
  });
}
