import { useState } from "react";
import { useParams } from "react-router-dom";
import { Plus, Trash2, Copy, Check, Link2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { useProject } from "@/hooks/use-projects";
import { useShareLinks, useCreateShareLink, useRevokeShareLink } from "@/hooks/use-share";
import { copyToClipboard, formatRelativeTime } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";

const createSchema = z.object({
  environmentId: z.string().min(1),
  pin: z.string().optional(),
  expiresAt: z.string().optional(),
  maxAccesses: z.coerce.number().min(1).optional(),
});
type CreateForm = z.infer<typeof createSchema>;

function ShareLinksForEnv({ environmentId, envName }: { environmentId: string; envName: string }) {
  const { data: links, isLoading } = useShareLinks(environmentId);
  const createLink = useCreateShareLink(environmentId);
  const revokeLink = useRevokeShareLink(environmentId);

  const [createOpen, setCreateOpen] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<Omit<CreateForm, "environmentId">>({});

  async function onCreateLink(data: Omit<CreateForm, "environmentId">) {
    try {
      const res = await createLink.mutateAsync({ pin: data.pin || undefined, expiresAt: data.expiresAt || undefined, maxAccesses: data.maxAccesses });
      reset();
      setCreateOpen(false);
      setCreatedUrl(res.url);
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to create link", description: getErrorMessage(err) });
    }
  }

  async function handleRevoke(id: string) {
    try {
      await revokeLink.mutateAsync(id);
      setRevokeId(null);
      toast({ title: "Link revoked" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to revoke", description: getErrorMessage(err) });
    }
  }

  async function handleCopy(url: string) {
    await copyToClipboard(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const activeLinks = links?.filter((l) => !l.revokedAt) ?? [];

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2.5">
        <h3 className="text-sm font-medium">{envName}</h3>
        <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Create link
        </Button>
      </div>

      {isLoading ? (
        <div className="p-4 space-y-2">
          {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
        </div>
      ) : activeLinks.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-muted-foreground text-sm">
          <Link2 className="h-6 w-6 mb-2" />
          No active share links
        </div>
      ) : (
        <div className="divide-y divide-border">
          {activeLinks.map((link) => {
            const url = `${window.location.origin}/share/${link.token}`;
            const isExpired = link.expiresAt && new Date(link.expiresAt) < new Date();
            const isExhausted = link.maxAccesses && link.accessCount >= link.maxAccesses;

            return (
              <div key={link.id} className="flex items-center gap-4 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-xs text-muted-foreground truncate">{url}</code>
                    {link.hasPin && <Badge variant="secondary" className="text-[10px]">PIN</Badge>}
                    {isExpired || isExhausted
                      ? <Badge variant="destructive" className="text-[10px]">Expired</Badge>
                      : <Badge variant="success" className="text-[10px]">Active</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {link.accessCount} accesses{link.maxAccesses ? ` / ${link.maxAccesses} max` : ""}
                    {link.expiresAt && ` · Expires ${formatRelativeTime(link.expiresAt)}`}
                    {" · "}Created {formatRelativeTime(link.createdAt)}
                  </p>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleCopy(url)}>
                  {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => setRevokeId(link.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Create share link</DialogTitle>
            <DialogDescription>Generate a link for <strong>{envName}</strong> that can be accessed without login.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onCreateLink)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>PIN protection <span className="text-muted-foreground">(optional)</span></Label>
              <div className="relative">
                <Input type={showPin ? "text" : "password"} placeholder="Leave blank for no PIN" {...register("pin")} />
                <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2" onClick={() => setShowPin((v) => !v)}>
                  {showPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Expiry <span className="text-muted-foreground">(optional)</span></Label>
              <Input type="datetime-local" {...register("expiresAt")} />
            </div>
            <div className="space-y-1.5">
              <Label>Max accesses <span className="text-muted-foreground">(optional)</span></Label>
              <Input type="number" min="1" placeholder="Unlimited" {...register("maxAccesses")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!createdUrl} onOpenChange={() => setCreatedUrl(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Share link created</DialogTitle>
            <DialogDescription>Copy and send this link. The recipient does not need an account.</DialogDescription>
          </DialogHeader>
          <div className="rounded-md bg-muted p-3 font-mono text-xs break-all">{createdUrl}</div>
          <Button onClick={() => createdUrl && handleCopy(createdUrl)} className="w-full">
            {copied ? <><Check className="h-4 w-4" /> Copied!</> : <><Copy className="h-4 w-4" /> Copy link</>}
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!revokeId} onOpenChange={() => setRevokeId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke share link?</AlertDialogTitle>
            <AlertDialogDescription>The link will immediately stop working.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => revokeId && handleRevoke(revokeId)}>
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function SharePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: project, isLoading } = useProject(projectId!);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 rounded-lg" />
      </div>
    );
  }

  if (!project) return <div className="p-6 text-muted-foreground">Project not found</div>;

  return (
    <div>
      <PageHeader title="Share Links" description={`Shareable links for ${project.name} environments`} />
      <div className="p-6 space-y-4">
        {project.environments?.map((env) => (
          <ShareLinksForEnv key={env.id} environmentId={env.id} envName={env.name} />
        ))}
      </div>
    </div>
  );
}
