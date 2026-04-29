import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";

const LOCAL_CONFIG = ".envguard.json";

interface LocalProjectConfig {
  project?: string;
  environment?: string;
  apiUrl?: string;
}

export function readLocalConfig(cwd = process.cwd()): LocalProjectConfig {
  const file = join(cwd, LOCAL_CONFIG);
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, "utf8")) as LocalProjectConfig;
  } catch {
    return {};
  }
}

export function writeLocalConfig(config: LocalProjectConfig, cwd = process.cwd()): void {
  const file = join(cwd, LOCAL_CONFIG);
  const existing = readLocalConfig(cwd);
  writeFileSync(file, JSON.stringify({ ...existing, ...config }, null, 2) + "\n", "utf8");
}

export function resolveProject(argProject?: string): string | undefined {
  return argProject ?? readLocalConfig().project;
}

export function resolveEnvironment(argEnv?: string): string | undefined {
  return argEnv ?? readLocalConfig().environment;
}
