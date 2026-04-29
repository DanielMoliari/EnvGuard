import { useState, useRef } from "react";
import { Eye, EyeOff, Copy, Check, Pencil, Trash2, History, Save, X } from "lucide-react";
import { cn, maskValue, copyToClipboard } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Secret } from "@/types";

interface SecretRowProps {
  secret: Secret;
  onSave: (key: string, value: string) => Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  onShowHistory: (secret: Secret) => void;
  canEdit: boolean;
}

export function SecretRow({ secret, onSave, onDelete, onShowHistory, canEdit }: SecretRowProps) {
  const [revealed, setRevealed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editValue, setEditValue] = useState(secret.value ?? "");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleCopy() {
    if (!secret.value) return;
    await copyToClipboard(secret.value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(secret.key, editValue);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  function startEdit() {
    setEditValue(secret.value ?? "");
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  const displayValue = revealed ? (secret.value ?? "") : maskValue(secret.value ?? "");

  return (
    <div className={cn("group flex items-center gap-3 border-b border-border px-4 py-2.5 transition-colors hover:bg-secondary/30", editing && "bg-secondary/50")}>
      {/* Key */}
      <div className="w-56 shrink-0">
        <span className="font-mono text-sm text-foreground">{secret.key}</span>
        {secret.version > 1 && (
          <span className="ml-2 font-mono text-[10px] text-muted-foreground">v{secret.version}</span>
        )}
      </div>

      {/* Value */}
      <div className="flex-1 min-w-0">
        {editing ? (
          <Input
            ref={inputRef}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
              if (e.key === "Escape") setEditing(false);
            }}
            className="h-7 font-mono text-sm"
          />
        ) : (
          <span
            className={cn(
              "font-mono text-sm",
              revealed ? "text-foreground select-all" : "text-muted-foreground tracking-widest",
            )}
          >
            {displayValue}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className={cn("flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity", editing && "opacity-100")}>
        {editing ? (
          <>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-success" onClick={handleSave} disabled={saving}>
              <Save className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditing(false)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setRevealed((v) => !v)}>
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleCopy} disabled={!secret.value}>
              {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            </Button>
            {canEdit && (
              <>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={startEdit}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onShowHistory(secret)}>
                  <History className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={() => onDelete(secret.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
