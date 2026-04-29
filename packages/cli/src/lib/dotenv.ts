import { readFileSync, writeFileSync, existsSync } from "fs";

export interface EnvEntry {
  key: string;
  value: string;
}

export function parseDotEnv(content: string): EnvEntry[] {
  return content
    .split("\n")
    .flatMap((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return [];
      const eq = trimmed.indexOf("=");
      if (eq < 0) return [];
      const key = trimmed.slice(0, eq).trim();
      const raw = trimmed.slice(eq + 1).trim();
      const value = raw.match(/^["'](.*)["']$/s)?.[1] ?? raw;
      return key ? [{ key, value }] : [];
    });
}

export function readDotEnvFile(filePath: string): EnvEntry[] {
  if (!existsSync(filePath)) return [];
  return parseDotEnv(readFileSync(filePath, "utf8"));
}

export function serializeDotEnv(entries: EnvEntry[]): string {
  return (
    entries
      .map(({ key, value }) => {
        const needsQuotes = value.includes("\n") || value.includes('"') || /\s/.test(value);
        const escaped = needsQuotes ? `"${value.replace(/"/g, '\\"')}"` : value;
        return `${key}=${escaped}`;
      })
      .join("\n") + "\n"
  );
}

export function writeDotEnvFile(filePath: string, entries: EnvEntry[]): void {
  writeFileSync(filePath, serializeDotEnv(entries), "utf8");
}

export function diffEnvs(
  left: EnvEntry[],
  right: EnvEntry[],
): {
  added: EnvEntry[];
  removed: EnvEntry[];
  changed: Array<{ key: string; from: string; to: string }>;
  unchanged: EnvEntry[];
} {
  const leftMap = new Map(left.map((e) => [e.key, e.value]));
  const rightMap = new Map(right.map((e) => [e.key, e.value]));
  const allKeys = new Set([...leftMap.keys(), ...rightMap.keys()]);

  const added: EnvEntry[] = [];
  const removed: EnvEntry[] = [];
  const changed: Array<{ key: string; from: string; to: string }> = [];
  const unchanged: EnvEntry[] = [];

  for (const key of [...allKeys].sort()) {
    const l = leftMap.get(key);
    const r = rightMap.get(key);
    if (l === undefined) added.push({ key, value: r! });
    else if (r === undefined) removed.push({ key, value: l });
    else if (l !== r) changed.push({ key, from: l, to: r });
    else unchanged.push({ key, value: l });
  }

  return { added, removed, changed, unchanged };
}
