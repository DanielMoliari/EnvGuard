import { NavLink, useParams } from "react-router-dom";
import {
  LayoutDashboard, FolderOpen, Settings, Key, Shield, Link2,
  ChevronLeft, ChevronRight, LogOut, Moon, Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth.store";
import { useUIStore } from "@/stores/ui.store";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { api } from "@/lib/api";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/projects", icon: FolderOpen, label: "Projects" },
  { to: "/audit", icon: Shield, label: "Audit Log" },
  { to: "/tokens", icon: Key, label: "API Tokens" },
  { to: "/share", icon: Link2, label: "Share Links" },
  { to: "/team", icon: Settings, label: "Team" },
];

export function Sidebar() {
  const { user, team, clearAuth } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar, theme, toggleTheme } = useUIStore();
  const { teamId } = useParams();

  async function handleLogout() {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    clearAuth();
    window.location.href = "/login";
  }

  const initials = user?.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) ?? "?";

  return (
    <aside
      className={cn(
        "flex h-screen flex-col border-r border-border bg-card transition-all duration-200",
        sidebarCollapsed ? "w-14" : "w-56",
      )}
    >
      {/* Logo */}
      <div className={cn("flex h-14 items-center border-b border-border px-3", sidebarCollapsed ? "justify-center" : "justify-between")}>
        {!sidebarCollapsed && (
          <span className="font-mono text-sm font-bold tracking-wider text-primary">EnvGuard</span>
        )}
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={toggleSidebar}>
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Team selector */}
      {!sidebarCollapsed && team && (
        <div className="px-3 py-2">
          <div className="rounded-md bg-muted px-2 py-1.5">
            <p className="truncate text-xs font-medium text-foreground">{team.name}</p>
            <p className="truncate text-[10px] text-muted-foreground">/{team.slug}</p>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={teamId ? to.replace("/", `/${teamId}`) : to}
            end={to === "/dashboard"}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors",
                isActive
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                sidebarCollapsed && "justify-center",
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-2 space-y-1">
        <Button variant="ghost" size={sidebarCollapsed ? "icon" : "sm"} className={cn("w-full", !sidebarCollapsed && "justify-start gap-3")} onClick={toggleTheme}>
          {theme === "dark" ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          {!sidebarCollapsed && <span>Toggle theme</span>}
        </Button>
        <Button variant="ghost" size={sidebarCollapsed ? "icon" : "sm"} className={cn("w-full text-muted-foreground hover:text-destructive", !sidebarCollapsed && "justify-start gap-3")} onClick={handleLogout}>
          <LogOut className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Sign out</span>}
        </Button>
        {!sidebarCollapsed && user && (
          <NavLink to="/settings" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary transition-colors">
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">{user.name}</p>
              <p className="truncate text-[10px] text-muted-foreground">{user.email}</p>
            </div>
          </NavLink>
        )}
      </div>
    </aside>
  );
}
