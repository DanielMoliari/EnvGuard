import { useState } from "react";
import { Plus, Trash2, Copy, Check, Key, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTokens, useCreateToken, useRevokeToken } from "@/hooks/use-tokens";
import { formatDate, formatRelativeTime, copyToClipboard } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";

const createSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  expiresAt: z.string().optional(),
});
type CreateForm = z.infer<typeof createSchema>;

export default function TokensPage() {
  const { data: tokens, isLoading } = useTokens();
  const createToken = useCreateToken();
  const revokeToken = useRevokeToken();

  const [createOpen, setCreateOpen] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
  });

  async function onCreateToken(data: CreateForm) {
    try {
      const res = await createToken.mutateAsync(data);
      reset();
      setCreateOpen(false);
      setNewToken(res.rawToken);
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to create token", description: getErrorMessage(err) });
    }
  }

  async function handleRevoke(id: string) {
    try {
      await revokeToken.mutateAsync(id);
      setRevokeId(null);
      toast({ title: "Token revoked" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to revoke token", description: getErrorMessage(err) });
    }
  }

  async function handleCopy(value: string) {
    await copyToClipboard(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const activeTokens = tokens?.filter((t) => !t.revokedAt) ?? [];
  const revokedTokens = tokens?.filter((t) => t.revokedAt) ?? [];

  return (
    <div>
      <PageHeader
        title="Personal Access Tokens"
        description="Tokens for CLI and API access — treat them like passwords"
        action={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New token
          </Button>
        }
      />

      <div className="p-6 space-y-6">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
          </div>
        ) : (
          <>
            {activeTokens.length > 0 ? (
              <div className="rounded-lg border border-border divide-y divide-border overflow-hidden">
                {activeTokens.map((token) => (
                  <div key={token.id} className="flex items-center gap-4 px-4 py-3">
                    <Key className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{token.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Created {formatDate(token.createdAt)}
                        {token.lastUsedAt && ` · Last used ${formatRelativeTime(token.lastUsedAt)}`}
                        {token.expiresAt && ` · Expires ${formatDate(token.expiresAt)}`}
                      </p>
                    </div>
                    <Badge variant="success">Active</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-destructive"
                      onClick={() => setRevokeId(token.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16">
                <Key className="h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">No active tokens</p>
                <p className="text-xs text-muted-foreground">Create a token to use with the EnvGuard CLI</p>
                <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" /> New token
                </Button>
              </div>
            )}

            {revokedTokens.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Revoked tokens</h3>
                <div className="rounded-lg border border-border divide-y divide-border overflow-hidden opacity-60">
                  {revokedTokens.map((token) => (
                    <div key={token.id} className="flex items-center gap-4 px-4 py-3">
                      <Key className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm line-through">{token.name}</p>
                        <p className="text-xs text-muted-foreground">Revoked {formatRelativeTime(token.revokedAt!)}</p>
                      </div>
                      <Badge variant="destructive">Revoked</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Create token</DialogTitle>
            <DialogDescription>Give this token a descriptive name for identification.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onCreateToken)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Token name</Label>
              <Input placeholder="My laptop / CI pipeline" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Expiry date <span className="text-muted-foreground">(optional)</span></Label>
              <Input type="date" {...register("expiresAt")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create token"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New token reveal */}
      <Dialog open={!!newToken} onOpenChange={() => setNewToken(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Token created</DialogTitle>
            <DialogDescription>Copy this token now — it won't be shown again.</DialogDescription>
          </DialogHeader>
          <div className="rounded-md bg-muted p-3 font-mono text-sm break-all">{newToken}</div>
          <Button onClick={() => newToken && handleCopy(newToken)} className="w-full">
            {copied ? <><Check className="h-4 w-4 text-success" /> Copied!</> : <><Copy className="h-4 w-4" /> Copy token</>}
          </Button>
        </DialogContent>
      </Dialog>

      {/* Revoke confirm */}
      <AlertDialog open={!!revokeId} onOpenChange={() => setRevokeId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke token?</AlertDialogTitle>
            <AlertDialogDescription>Any scripts using this token will stop working immediately.</AlertDialogDescription>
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
