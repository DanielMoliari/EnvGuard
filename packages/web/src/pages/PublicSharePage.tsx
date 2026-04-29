import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Copy, Check, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { maskValue, copyToClipboard } from "@/lib/utils";
import type { Secret } from "@/types";

export default function PublicSharePage() {
  const { token } = useParams<{ token: string }>();
  const [pin, setPin] = useState("");
  const [pinSubmitted, setPinSubmitted] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["share", token, pinSubmitted],
    queryFn: async () => {
      const { data } = await api.post<{ secrets: Secret[]; environmentName: string }>(
        `/share/${token}`,
        pinSubmitted ? { pin } : {},
      );
      return data;
    },
    retry: false,
    enabled: true,
  });

  const needsPin = !data && !isLoading && error;
  const isPinError = needsPin && (error as { response?: { status?: number } })?.response?.status === 401;

  function toggleReveal(key: string) {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleCopy(key: string, value: string) {
    await copyToClipboard(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPinSubmitted(true);
    await refetch();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-start bg-background px-4 pt-16">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="rounded-full bg-primary/10 p-3">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
          </div>
          <h1 className="font-mono text-xl font-bold tracking-wider text-primary">EnvGuard</h1>
          <p className="text-sm text-muted-foreground">Shared environment secrets</p>
        </div>

        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-md" />)}
          </div>
        )}

        {!isLoading && !data && isPinError && (
          <div className="rounded-lg border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              <p className="text-sm font-medium">This link is PIN protected</p>
            </div>
            <form onSubmit={handlePinSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Enter PIN</Label>
                <Input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••••"
                  className="font-mono tracking-widest"
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full" disabled={!pin}>
                <Lock className="h-4 w-4" /> Unlock
              </Button>
            </form>
          </div>
        )}

        {!isLoading && !data && !isPinError && error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-center">
            <p className="text-sm text-destructive font-medium">This link is invalid or has expired</p>
          </div>
        )}

        {data && (
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="border-b border-border bg-muted/30 px-4 py-2.5 flex items-center justify-between">
              <span className="text-sm font-medium">{data.environmentName}</span>
              <span className="text-xs text-muted-foreground">{data.secrets.length} secrets</span>
            </div>
            <div className="flex items-center gap-3 border-b border-border bg-muted/20 px-4 py-1.5">
              <span className="w-56 shrink-0 text-xs font-medium text-muted-foreground uppercase tracking-wider">Key</span>
              <span className="flex-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">Value</span>
            </div>
            {data.secrets.map((secret) => {
              const revealed = revealedKeys.has(secret.key);
              return (
                <div key={secret.key} className="group flex items-center gap-3 border-b border-border px-4 py-2.5 hover:bg-secondary/20 transition-colors last:border-0">
                  <span className="w-56 shrink-0 font-mono text-sm">{secret.key}</span>
                  <span className={`flex-1 font-mono text-sm min-w-0 truncate ${revealed ? "text-foreground" : "text-muted-foreground tracking-widest"}`}>
                    {revealed ? (secret.value ?? "") : maskValue(secret.value ?? "")}
                  </span>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleReveal(secret.key)}>
                      {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleCopy(secret.key, secret.value ?? "")}>
                      {copiedKey === secret.key ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground">
          Powered by{" "}
          <span className="font-mono font-semibold text-primary">EnvGuard</span>
          {" "}— encrypted environment variables
        </p>
      </div>
    </div>
  );
}
