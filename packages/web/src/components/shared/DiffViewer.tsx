import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { Secret } from "@/types";

interface DiffViewerProps {
  leftLabel: string;
  rightLabel: string;
  leftSecrets: Secret[];
  rightSecrets: Secret[];
}

type DiffLine =
  | { type: "unchanged"; key: string; value: string }
  | { type: "added"; key: string; value: string }
  | { type: "removed"; key: string; value: string }
  | { type: "changed"; key: string; leftValue: string; rightValue: string };

export function DiffViewer({ leftLabel, rightLabel, leftSecrets, rightSecrets }: DiffViewerProps) {
  const diff = useMemo<DiffLine[]>(() => {
    const leftMap = new Map(leftSecrets.map((s) => [s.key, s.value ?? ""]));
    const rightMap = new Map(rightSecrets.map((s) => [s.key, s.value ?? ""]));
    const allKeys = Array.from(new Set([...leftMap.keys(), ...rightMap.keys()])).sort();

    return allKeys.map((key): DiffLine => {
      const l = leftMap.get(key);
      const r = rightMap.get(key);
      if (l === undefined) return { type: "added", key, value: r! };
      if (r === undefined) return { type: "removed", key, value: l };
      if (l !== r) return { type: "changed", key, leftValue: l, rightValue: r };
      return { type: "unchanged", key, value: l };
    });
  }, [leftSecrets, rightSecrets]);

  const added = diff.filter((d) => d.type === "added").length;
  const removed = diff.filter((d) => d.type === "removed").length;
  const changed = diff.filter((d) => d.type === "changed").length;

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-border bg-muted/50 px-4 py-2.5">
        <div className="flex-1 font-mono text-sm font-medium">{leftLabel}</div>
        <div className="flex gap-3 text-xs">
          {added > 0 && <span className="text-success">+{added} added</span>}
          {removed > 0 && <span className="text-destructive">−{removed} removed</span>}
          {changed > 0 && <span className="text-warning">~{changed} changed</span>}
        </div>
        <div className="flex-1 text-right font-mono text-sm font-medium">{rightLabel}</div>
      </div>

      {/* Diff rows */}
      <div className="divide-y divide-border">
        {diff.map((line) => (
          <div key={line.key} className={cn("flex font-mono text-sm", line.type === "unchanged" && "opacity-40")}>
            {/* Left side */}
            <div className={cn("flex-1 flex items-start gap-2 px-4 py-2", line.type === "removed" && "bg-destructive/10", line.type === "changed" && "bg-warning/10")}>
              <span className="w-4 shrink-0 text-muted-foreground">
                {line.type === "removed" ? "−" : line.type === "changed" ? "~" : " "}
              </span>
              <span className="text-muted-foreground w-48 shrink-0 truncate">{line.key}</span>
              <span className={cn("truncate text-xs", line.type === "removed" ? "text-destructive" : "text-foreground")}>
                {"leftValue" in line ? line.leftValue : "value" in line ? line.value : ""}
              </span>
            </div>

            {/* Divider */}
            <div className="w-px bg-border" />

            {/* Right side */}
            <div className={cn("flex-1 flex items-start gap-2 px-4 py-2", line.type === "added" && "bg-success/10", line.type === "changed" && "bg-success/10")}>
              <span className="w-4 shrink-0 text-muted-foreground">
                {line.type === "added" ? "+" : line.type === "changed" ? "~" : " "}
              </span>
              <span className="text-muted-foreground w-48 shrink-0 truncate">{line.key}</span>
              <span className={cn("truncate text-xs", line.type === "added" ? "text-success" : line.type === "changed" ? "text-success" : "text-foreground")}>
                {"rightValue" in line ? line.rightValue : "value" in line ? line.value : ""}
              </span>
            </div>
          </div>
        ))}
        {diff.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">Environments are identical</div>
        )}
      </div>
    </div>
  );
}
