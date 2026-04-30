import { homedir } from "os";
import { join } from "path";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";

const CONFIG_DIR = join(homedir(), ".envguard");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");

interface StoredConfig {
  apiUrl: string;
  token?: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  teamId?: string;
  teamSlug?: string;
  currentProject?: string;
}

const DEFAULTS: StoredConfig = {
  apiUrl: "http://localhost:64840",
};

function ensureDir(): void {
  if (!existsSync(CONFIG_DIR)) mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
}

export function readConfig(): StoredConfig {
  ensureDir();
  if (!existsSync(CONFIG_FILE)) return { ...DEFAULTS };
  try {
    return { ...DEFAULTS, ...JSON.parse(readFileSync(CONFIG_FILE, "utf8")) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeConfig(updates: Partial<StoredConfig>): void {
  ensureDir();
  const current = readConfig();
  writeFileSync(CONFIG_FILE, JSON.stringify({ ...current, ...updates }, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
}

export function clearAuth(): void {
  const cfg = readConfig();
  const { token: _, userId: __, userEmail: ___, userName: ____, teamId: _____, teamSlug: ______, ...rest } = cfg;
  ensureDir();
  writeFileSync(CONFIG_FILE, JSON.stringify(rest, null, 2), { encoding: "utf8", mode: 0o600 });
}

export function getToken(): string | undefined {
  return readConfig().token;
}

export function isAuthenticated(): boolean {
  return !!getToken();
}
