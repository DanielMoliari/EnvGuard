import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Plus, Upload, Download, GitCompare, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout/PageHeader";
import { SecretRow } from "@/components/shared/SecretRow";
import { DiffViewer } from "@/components/shared/DiffViewer";
import { useProject } from "@/hooks/use-projects";
import { useSecrets, useCreateSecret, useUpdateSecret, useDeleteSecret, useBulkImport, useSecretVersions } from "@/hooks/use-secrets";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import type { Secret } from "@/types";

function parseDotEnv(text: string): Array<{ key: string; value: string }> {
  return text
    .split("\n")
    .filter((l) => l.trim() && !l.trim().startsWith("#"))
    .flatMap((l) => {
      const eq = l.indexOf("=");
      if (eq < 0) return [];
      const key = l.slice(0, eq).trim();
      const raw = l.slice(eq + 1).trim();
      const value = raw.replace(/^["']|["']$/g, "");
      return key ? [{ key: key.toUpperCase(), value }] : [];
    });
}

function EnvTab({ environmentId, canEdit }: { environmentId: string; canEdit: boolean }) {
  const { data: secrets, isLoading } = useSecrets(environmentId);
  const createSecret = useCreateSecret(environmentId);
  const updateSecret = useUpdateSecret(environmentId);
  const deleteSecret = useDeleteSecret(environmentId);
  const bulkImport = useBulkImport(environmentId);

  const [addKey, setAddKey] = useState("");
  const [addValue, setAddValue] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [historySecret, setHistorySecret] = useState<Secret | null>(null);

  const { data: versions, isFetching: versionsLoading } = useSecretVersions(environmentId, historySecret?.id ?? "", !!historySecret);

  async function handleAdd() {
    if (!addKey.trim()) return;
    try {
      await createSecret.mutateAsync({ key: addKey.trim().toUpperCase(), value: addValue });
      setAddKey("");
      setAddValue("");
      toast({ title: "Secret saved" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to save", description: getErrorMessage(err) });
    }
  }

  async function handleSave(id: string, value: string) {
    await updateSecret.mutateAsync({ id, value });
    toast({ title: "Secret updated" });
  }

  async function handleDelete(id: string) {
    try {
      await deleteSecret.mutateAsync(id);
      setDeleteId(null);
      toast({ title: "Secret deleted" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to delete", description: getErrorMessage(err) });
    }
  }

  function handleExport() {
    if (!secrets) return;
    const content = secrets.map((s) => `${s.key}=${s.value ?? ""}`).join("\n");
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ".env";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleBulkImport() {
    const pairs = parseDotEnv(bulkText);
    if (pairs.length === 0) return;
    try {
      await bulkImport.mutateAsync(pairs);
      setBulkOpen(false);
      setBulkText("");
      toast({ title: `Imported ${pairs.length} secrets` });
    } catch (err) {
      toast({ variant: "destructive", title: "Import failed", description: getErrorMessage(err) });
    }
  }

  if (isLoading) return (
    <div className="space-y-px p-4">
      {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-md" />)}
    </div>
  );

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <span className="mr-auto text-xs text-muted-foreground">{secrets?.length ?? 0} secrets</span>
        {canEdit && (
          <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
            <Upload className="h-3.5 w-3.5" /> Import .env
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={handleExport} disabled={!secrets?.length}>
          <Download className="h-3.5 w-3.5" /> Export
        </Button>
      </div>

      <div className="flex items-center gap-3 border-b border-border bg-muted/30 px-4 py-1.5">
        <span className="w-56 shrink-0 text-xs font-medium text-muted-foreground uppercase tracking-wider">Key</span>
        <span className="flex-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">Value</span>
        <span className="w-28 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</span>
      </div>

      {secrets && secrets.length > 0
        ? secrets.map((secret) => (
          <SecretRow
            key={secret.id}
            secret={secret}
            onSave={handleSave}
            onDelete={(id) => setDeleteId(id)}
            onShowHistory={setHistorySecret}
            canEdit={canEdit}
          />
        ))
        : (
          <div className="flex flex-col items-center py-12 text-center text-muted-foreground">
            <p className="text-sm">No secrets yet</p>
            {canEdit && <p className="text-xs">Add your first secret below or import a .env file</p>}
          </div>
        )}

      {canEdit && (
        <div className="flex items-center gap-3 border-t border-border px-4 py-2">
          <Input
            placeholder="SECRET_KEY"
            value={addKey}
            onChange={(e) => setAddKey(e.target.value.toUpperCase())}
            className="w-56 shrink-0 font-mono h-8 text-sm"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Input
            placeholder="secret value"
            value={addValue}
            onChange={(e) => setAddValue(e.target.value)}
            className="flex-1 font-mono h-8 text-sm"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button size="sm" onClick={handleAdd} disabled={!addKey.trim() || createSecret.isPending}>
            {createSecret.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          </Button>
        </div>
      )}

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import .env file</DialogTitle>
            <DialogDescription>Paste your .env contents. Existing keys will be overwritten.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"DATABASE_URL=postgres://...\nAPI_KEY=sk-..."}
            className="font-mono text-sm min-h-[200px]"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>Cancel</Button>
            <Button onClick={handleBulkImport} disabled={bulkImport.isPending || !bulkText.trim()}>
              {bulkImport.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Import ${parseDotEnv(bulkText).length} secrets`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete secret?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the secret and all its version history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => deleteId && handleDelete(deleteId)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!historySecret} onOpenChange={() => setHistorySecret(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Version history — <code className="font-mono text-sm">{historySecret?.key}</code></DialogTitle>
          </DialogHeader>
          {versionsLoading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-1">
              {versions?.map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <div>
                    <Badge variant="secondary" className="font-mono text-[10px]">v{v.version}</Badge>
                    <span className="ml-2 text-muted-foreground text-xs">{v.changedByUser?.name ?? "Unknown"}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(v.changedAt)}</span>
                </div>
              ))}
              {!versions?.length && <p className="py-4 text-center text-sm text-muted-foreground">No history available</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DiffDialogContent({ envs }: { envs: Array<{ id: string; name: string }> }) {
  const [leftId, setLeftId] = useState(envs[0]?.id ?? "");
  const [rightId, setRightId] = useState(envs[1]?.id ?? "");
  const { data: leftSecrets } = useSecrets(leftId);
  const { data: rightSecrets } = useSecrets(rightId);

  const leftEnv = envs.find((e) => e.id === leftId);
  const rightEnv = envs.find((e) => e.id === rightId);

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="flex-1 space-y-1.5">
          <Label>Left environment</Label>
          <select value={leftId} onChange={(e) => setLeftId(e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
            {envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div className="flex-1 space-y-1.5">
          <Label>Right environment</Label>
          <select value={rightId} onChange={(e) => setRightId(e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
            {envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
      </div>
      {leftSecrets && rightSecrets && (
        <DiffViewer
          leftLabel={leftEnv?.name ?? ""}
          rightLabel={rightEnv?.name ?? ""}
          leftSecrets={leftSecrets}
          rightSecrets={rightSecrets}
        />
      )}
    </div>
  );
}

export default function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: project, isLoading } = useProject(projectId!);
  const [activeEnv, setActiveEnv] = useState<string>("");
  const [diffOpen, setDiffOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!project) return <div className="p-6 text-muted-foreground">Project not found</div>;

  const envs = project.environments ?? [];
  const currentEnv = activeEnv || envs[0]?.id || "";

  return (
    <div>
      <PageHeader
        title={project.name}
        description={`/${project.slug}`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setDiffOpen(true)} disabled={envs.length < 2}>
              <GitCompare className="h-4 w-4" /> Compare
            </Button>
            <Link to={`/projects/${projectId}/share`}>
              <Button variant="outline" size="sm">Share</Button>
            </Link>
          </div>
        }
      />

      <div className="p-6">
        {envs.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-muted-foreground">
            <p>No environments configured</p>
          </div>
        ) : (
          <Tabs value={currentEnv} onValueChange={setActiveEnv}>
            <TabsList className="mb-4">
              {envs.map((env) => (
                <TabsTrigger key={env.id} value={env.id}>
                  {env.name}
                  {env._count?.secrets !== undefined && (
                    <span className="ml-1.5 rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">{env._count.secrets}</span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
            {envs.map((env) => (
              <TabsContent key={env.id} value={env.id}>
                <div className="rounded-lg border border-border overflow-hidden">
                  <EnvTab environmentId={env.id} canEdit={true} />
                </div>
              </TabsContent>
            ))}
          </Tabs>
        )}
      </div>

      <Dialog open={diffOpen} onOpenChange={setDiffOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Compare environments</DialogTitle>
          </DialogHeader>
          <DiffDialogContent envs={envs} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
