import { Command } from "commander";
import chalk from "chalk";
import { readConfig, isAuthenticated } from "../lib/config.js";
import { printError } from "../lib/output.js";

export function whoamiCommand(): Command {
  const cmd = new Command("whoami");
  cmd.description("Show the currently authenticated user").action(() => {
    if (!isAuthenticated()) {
      printError("Not authenticated. Run `envguard login` first.");
      process.exit(1);
    }

    const cfg = readConfig();
    console.log(`${chalk.bold("User:")}    ${cfg.userName ?? "—"} (${cfg.userEmail ?? "—"})`);
    console.log(`${chalk.bold("Team:")}    ${cfg.teamSlug ?? "—"}`);
    console.log(`${chalk.bold("Server:")}  ${cfg.apiUrl}`);
  });
  return cmd;
}
