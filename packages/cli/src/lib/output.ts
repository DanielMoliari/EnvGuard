import chalk from "chalk";

export const c = {
  key: (s: string) => chalk.cyan(s),
  value: (s: string) => chalk.dim(s),
  masked: (s: string) => chalk.dim("•".repeat(Math.min(s.length, 16))),
  added: (s: string) => chalk.green(s),
  removed: (s: string) => chalk.red(s),
  changed: (s: string) => chalk.yellow(s),
  muted: (s: string) => chalk.dim(s),
  bold: (s: string) => chalk.bold(s),
  error: (s: string) => chalk.red(s),
  success: (s: string) => chalk.green(s),
  warn: (s: string) => chalk.yellow(s),
  primary: (s: string) => chalk.blue(s),
  envLabel: (s: string) => chalk.bgBlue.white(` ${s} `),
};

export function printError(message: string): void {
  console.error(`${chalk.red("✖")} ${message}`);
}

export function printSuccess(message: string): void {
  console.log(`${chalk.green("✔")} ${message}`);
}

export function printWarn(message: string): void {
  console.warn(`${chalk.yellow("⚠")} ${message}`);
}

export function printInfo(message: string): void {
  console.log(`${chalk.blue("ℹ")} ${message}`);
}

export function maskValue(value: string): string {
  if (value.length === 0) return chalk.dim("(empty)");
  const visible = value.slice(0, 4);
  return chalk.dim(`${visible}${"•".repeat(Math.min(value.length - 4, 12))}`);
}

export function printTable(rows: Array<Record<string, string>>, columns: string[]): void {
  const widths = columns.map((col) =>
    Math.max(col.length, ...rows.map((r) => (r[col] ?? "").length)),
  );
  const header = columns.map((col, i) => chalk.bold(col.toUpperCase().padEnd(widths[i]!))).join("  ");
  const divider = widths.map((w) => "─".repeat(w)).join("  ");
  console.log(header);
  console.log(chalk.dim(divider));
  for (const row of rows) {
    console.log(columns.map((col, i) => (row[col] ?? "").padEnd(widths[i]!)).join("  "));
  }
}
