import { Command } from "commander";
import ora from "ora";
import { api } from "../lib/api.js";
import { clearAuth, isAuthenticated } from "../lib/config.js";
import { printSuccess, printWarn } from "../lib/output.js";

export function logoutCommand(): Command {
  const cmd = new Command("logout");
  cmd.description("Clear local credentials").action(async () => {
    if (!isAuthenticated()) {
      printWarn("Not currently logged in.");
      return;
    }

    const spinner = ora("Signing out…").start();
    try {
      await api.post("/auth/logout");
    } catch {
      // best-effort server logout — clear locally regardless
    }
    clearAuth();
    spinner.succeed("Signed out successfully.");
    printSuccess("Local credentials cleared.");
  });
  return cmd;
}
