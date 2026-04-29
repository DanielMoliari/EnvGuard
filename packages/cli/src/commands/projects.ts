import { Command } from "commander";
import ora from "ora";
import chalk from "chalk";
import { api, handleApiError } from "../lib/api.js";
import { readConfig, isAuthenticated } from "../lib/config.js";
import { printError, printTable, c } from "../lib/output.js";

interface Project {
  id: string;
  name: string;
  slug: string;
  updatedAt: string;
  _count?: { environments: number };
}

export function projectsCommand(): Command {
  const cmd = new Command("projects");
  cmd.description("List projects in your team").action(async () => {
    if (!isAuthenticated()) {
      printError("Not authenticated. Run `envguard login` first.");
      process.exit(1);
    }

    const cfg = readConfig();
    const spinner = ora("Fetching projects…").start();

    try {
      const projects = await api.get<Project[]>(`/teams/${cfg.teamId}/projects`);
      spinner.stop();

      if (projects.length === 0) {
        console.log(chalk.dim("No projects found. Create one in the web UI."));
        return;
      }

      console.log();
      printTable(
        projects.map((p) => ({
          Project: c.bold(p.name),
          Slug: c.muted(p.slug),
          Environments: String(p._count?.environments ?? 0),
          Updated: new Date(p.updatedAt).toLocaleDateString(),
        })),
        ["Project", "Slug", "Environments", "Updated"],
      );
      console.log();
      console.log(chalk.dim(`${projects.length} project(s) in team ${chalk.bold(cfg.teamSlug ?? "")}`));
    } catch (err) {
      spinner.fail("Failed to fetch projects");
      handleApiError(err);
    }
  });
  return cmd;
}
