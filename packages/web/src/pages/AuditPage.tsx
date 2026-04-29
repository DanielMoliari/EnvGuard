import { useState } from "react";
import { Search, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { AuditTimeline } from "@/components/shared/AuditTimeline";
import { useAuditLogs } from "@/hooks/use-audit";
import type { AuditAction } from "@/types";

const ACTION_OPTIONS: { label: string; value: AuditAction | "ALL" }[] = [
  { label: "All actions", value: "ALL" },
  { label: "Secret created", value: "SECRET_CREATED" },
  { label: "Secret updated", value: "SECRET_UPDATED" },
  { label: "Secret deleted", value: "SECRET_DELETED" },
  { label: "Secret accessed", value: "SECRET_ACCESSED" },
  { label: "Environment created", value: "ENVIRONMENT_CREATED" },
  { label: "Project created", value: "PROJECT_CREATED" },
  { label: "Member invited", value: "MEMBER_INVITED" },
  { label: "Token created", value: "TOKEN_CREATED" },
  { label: "User login", value: "USER_LOGIN" },
];

const PAGE_SIZE = 25;

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useAuditLogs({
    page,
    limit: PAGE_SIZE,
    action: action !== "ALL" ? action : undefined,
  });

  const logs = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filtered = search
    ? logs.filter(
        (l) =>
          l.user?.name.toLowerCase().includes(search.toLowerCase()) ||
          l.action.toLowerCase().includes(search.toLowerCase()) ||
          l.resource.toLowerCase().includes(search.toLowerCase()),
      )
    : logs;

  return (
    <div>
      <PageHeader title="Audit Log" description="Complete record of all team activity" />

      <div className="p-6 space-y-4">
        {/* Filters */}
        <div className="flex gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Filter by user, action, resource…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={action} onValueChange={(v) => { setAction(v); setPage(1); }}>
            <SelectTrigger className="w-48">
              <Filter className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACTION_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Timeline */}
        <div className="rounded-lg border border-border overflow-hidden">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex gap-4">
                  <Skeleton className="h-7 w-7 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <AuditTimeline logs={filtered} />
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{total} events total</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
                Previous
              </Button>
              <span className="px-2">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
