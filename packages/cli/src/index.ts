import { Command } from "commander";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { join, dirname } from "path";
import { loginCommand } from "./commands/login.js";
import { logoutCommand } from "./commands/logout.js";
import { whoamiCommand } from "./commands/whoami.js";
import { projectsCommand } from "./commands/projects.js";
import { pullCommand } from "./commands/pull.js";
import { pushCommand } from "./commands/push.js";
import { diffCommand } from "./commands/diff.js";
import { printError } from "./lib/output.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function getVersion(): string {
  try {
    const pkgPath = join(__dirname, "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version: string };
    return pkg.version;
  } catch {
    return "0.1.0";
  }
}

const program = new Command();

program
  .name("envguard")
  .description("Encrypted environment variable manager for development teams")
  .version(getVersion(), "-v, --version")
  .helpOption("-h, --help", "Display help");

program.addCommand(loginCommand());
program.addCommand(logoutCommand());
program.addCommand(whoamiCommand());
program.addCommand(projectsCommand());
program.addCommand(pullCommand());
program.addCommand(pushCommand());
program.addCommand(diffCommand());

program.addHelpText(
  "after",
  `
Examples:
  $ envguard login
  $ envguard login --token <pat>
  $ envguard projects
  $ envguard pull my-app --env=dev
  $ envguard push my-app --env=staging
  $ envguard diff my-app --from=dev --to=prod
  $ envguard whoami
  $ envguard logout
`,
);

program.configureOutput({
  outputError: (str) => printError(str.replace(/^error: /i, "")),
});

program.parseAsync(process.argv).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  printError(message);
  process.exit(1);
});
