import { formatRelativeTime } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { AuditLog, AuditAction } from "@/types";

const actionLabels: Record<AuditAction, string> = {
  SECRET_CREATED: "created secret",
  SECRET_UPDATED: "updated secret",
  SECRET_DELETED: "deleted secret",
  SECRET_ACCESSED: "accessed secret",
  ENVIRONMENT_CREATED: "created environment",
  ENVIRONMENT_DELETED: "deleted environment",
  PROJECT_CREATED: "created project",
  PROJECT_DELETED: "deleted project",
  MEMBER_INVITED: "invited member",
  MEMBER_REMOVED: "removed member",
  MEMBER_ROLE_CHANGED: "changed member role",
  TOKEN_CREATED: "created token",
  TOKEN_REVOKED: "revoked token",
  SHARE_LINK_CREATED: "created share link",
  SHARE_LINK_ACCESSED: "accessed share link",
  USER_LOGIN: "signed in",
  USER_LOGOUT: "signed out",
};

const actionVariant: Record<string, "default" | "destructive" | "success" | "secondary"> = {
  SECRET_DELETED: "destructive",
  ENVIRONMENT_DELETED: "destructive",
  PROJECT_DELETED: "destructive",
  MEMBER_REMOVED: "destructive",
  TOKEN_REVOKED: "destructive",
  SECRET_CREATED: "success",
  ENVIRONMENT_CREATED: "success",
  PROJECT_CREATED: "success",
  MEMBER_INVITED: "success",
  TOKEN_CREATED: "success",
};

interface AuditTimelineProps {
  logs: AuditLog[];
}

export function AuditTimeline({ logs }: AuditTimelineProps) {
  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <p className="text-sm">No audit events found</p>
      </div>
    );
  }

  return (
    <div className="relative space-y-0">
      {logs.map((log, i) => {
        const initials = log.user?.name
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2) ?? "?";
        const variant = actionVariant[log.action] ?? "secondary";
        const label = actionLabels[log.action] ?? log.action;
        const resource = log.resource.split(":").slice(1).join(":") || log.resource;

        return (
          <div key={log.id} className="flex gap-4 px-4 py-3 hover:bg-secondary/20 transition-colors">
            {/* Timeline line */}
            <div className="relative flex flex-col items-center">
              <Avatar className="h-7 w-7 shrink-0 z-10">
                <AvatarFallback className="text-[9px]">{initials}</AvatarFallback>
              </Avatar>
              {i < logs.length - 1 && <div className="absolute top-7 bottom-0 w-px bg-border" />}
            </div>

            <div className="flex-1 min-w-0 pb-3">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-sm font-medium">{log.user?.name ?? "Unknown"}</span>
                <span className="text-sm text-muted-foreground">{label}</span>
                {resource && <code className="font-mono text-xs text-foreground bg-secondary px-1 py-0.5 rounded">{resource}</code>}
                <Badge variant={variant} className="text-[10px] px-1.5 py-0">{log.action.replace(/_/g, " ")}</Badge>
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                <span>{formatRelativeTime(log.createdAt)}</span>
                {log.ip && <span className="font-mono">{log.ip}</span>}
              </div>
              {log.details && Object.keys(log.details).length > 0 && (
                <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                  {Object.entries(log.details).map(([k, v]) => (
                    <span key={k} className="mr-3">{k}: <span className="text-foreground">{String(v)}</span></span>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
