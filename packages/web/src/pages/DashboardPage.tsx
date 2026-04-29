import { Link } from "react-router-dom";
import { Plus, FolderOpen, Clock, Key } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout/PageHeader";
import { useProjects, useCreateProject } from "@/hooks/use-projects";
import { useAuthStore } from "@/stores/auth.store";
import { formatRelativeTime } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";

const createSchema = z.object({ name: z.string().min(2, "Name must be at least 2 characters") });
type CreateForm = z.infer<typeof createSchema>;

export default function DashboardPage() {
  const { user, team } = useAuthStore();
  const { data: projects, isLoading } = useProjects();
  const createProject = useCreateProject();
  const [createOpen, setCreateOpen] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
  });

  async function onCreateProject(data: CreateForm) {
    try {
      await createProject.mutateAsync(data);
      reset();
      setCreateOpen(false);
      toast({ title: "Project created" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to create project", description: getErrorMessage(err) });
    }
  }

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.name.split(" ")[0]}`}
        description={team ? `${team.name} workspace` : undefined}
        action={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New project
          </Button>
        }
      />

      <div className="p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Projects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2">
                <span className="text-3xl font-bold">{projects?.length ?? "—"}</span>
                <FolderOpen className="mb-1 h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Last Updated</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2">
                <span className="text-sm font-medium">
                  {projects && projects.length > 0
                    ? formatRelativeTime(projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]!.updatedAt)
                    : "—"}
                </span>
                <Clock className="mb-0.5 h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-2 sm:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Environments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2">
                <span className="text-3xl font-bold">
                  {projects?.reduce((sum, p) => sum + (p._count?.environments ?? 0), 0) ?? "—"}
                </span>
                <Key className="mb-1 h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Projects grid */}
        <div>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground uppercase tracking-wider">Projects</h2>
          {isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-lg" />
              ))}
            </div>
          ) : projects && projects.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <Link key={project.id} to={`/projects/${project.id}`}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{project.name}</p>
                          <p className="font-mono text-xs text-muted-foreground">/{project.slug}</p>
                        </div>
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          {project._count?.environments ?? 0} envs
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">Updated {formatRelativeTime(project.updatedAt)}</p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16">
              <FolderOpen className="h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No projects yet</p>
              <p className="text-xs text-muted-foreground">Create your first project to get started</p>
              <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> New project
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onCreateProject)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="proj-name">Project name</Label>
              <Input id="proj-name" placeholder="my-app" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
