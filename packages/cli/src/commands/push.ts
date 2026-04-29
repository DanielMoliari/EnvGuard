import { Command } from "commander";
import { join } from "path";
import { existsSync } from "fs";
import ora from "ora";
import chalk from "chalk";
import { api, handleApiError } from "../lib/api.js";
import { readConfig, isAuthenticated } from "../lib/config.js";
import { readDotEnvFile } from "../lib/dotenv.js";
import { resolveProject, resolveEnvironment, writeLocalConfig } from "../lib/project.js";
import { printError, printSuccess, printWarn, c, maskValue } from "../lib/output.js";
import { confirm } from "../lib/prompt.js";

interface Project { id: string; name: string; slug: string }
interface Environment { id: string; name: string }

const PRODUCTION_ENVS = new Set(["prod", "production", "live"]);

async function resolveIds(
  projectSlug: string,
  envName: string,
  teamId: string,
): Promise<{ projectId: string; environmentId: string }> {
  const projects = await api.get<Project[]>(`/teams/${teamId}/projects`);
  const project = projects.find((p) => p.slug === projectSlug || p.name === projectSlug);
  if (!project) throw new Error(`Project "${projectSlug}" not found.`);

  const detail = await api.get<{ environments: Environment[] }>(`/projects/${project.id}`);
  const env = detail.environments.find((e) => e.name.toLowerCase() === envName.toLowerCase());
  if (!env) {
    const available = detail.environments.map((e) => e.name).join(", ");
    throw new Error(`Environment "${envName}" not found. Available: ${available}`);
  }

  return { projectId: project.id, environmentId: env.id };
}

export function pushCommand(): Command {
  const cmd = new Command("push");
  cmd
    .description("Push local .env file to the server")
    .argument("[project]", "Project slug or name")
    .option("--env <environment>", "Target environment (e.g. dev, staging, prod)")
    .option("--input <file>", "Input file path (default: .env)", ".env")
    .option("--yes", "Skip all confirmation prompts")
    .action(async (argProject: string | undefined, opts: { env?: string; input: string; yes?: boolean }) => {
      if (!isAuthenticated()) {
        printError("Not authenticated. Run `envguard login` first.");
        process.exit(1);
      }

      const projectSlug = resolveProject(argProject);
      const envName = resolveEnvironment(opts.env);

      if (!projectSlug) {
        printError("No project specified. Use `envguard push <project>` or add a .envguard.json.");
        process.exit(1);
      }
      if (!envName) {
        printError("No environment specified. Use --env <name> or add \"environment\" to .envguard.json.");
        process.exit(1);
      }

      const inputPath = join(process.cwd(), opts.input);
      if (!existsSync(inputPath)) {
        printError(`File not found: ${opts.input}`);
        process.exit(1);
      }

      const entries = readDotEnvFile(inputPath);
      if (entries.length === 0) {
        printWarn(`${opts.input} is empty. Nothing to push.`);
        return;
      }

      // Production guard
      const isProd = PRODUCTION_ENVS.has(envName.toLowerCase());
      if (isProd && !opts.yes) {
        console.log();
        console.log(`${chalk.bgRed.white.bold(" PRODUCTION ")} You are about to push to ${chalk.bold(envName)}.`);
        console.log(chalk.dim(`  This will overwrite ${entries.length} secret(s) in the live environment.`));
        console.log();
        const ok = await confirm("Are you sure you want to push to production?", false);
        if (!ok) {
          console.log(chalk.dim("Aborted."));
          return;
        }
      }

      console.log();
      console.log(chalk.bold(`  Secrets to push (${entries.length}):`));
      for (const e of entries) {
        console.log(`  ${c.key(e.key.padEnd(32))} ${maskValue(e.value)}`);
      }
      console.log();

      if (!isProd && !opts.yes) {
        const ok = await confirm(`Push ${entries.length} secret(s) to ${chalk.bold(envName)}?`, true);
        if (!ok) {
          console.log(chalk.dim("Aborted."));
          return;
        }
      }

      const cfg = readConfig();
      const spinner = ora(`Pushing to ${chalk.bold(envName)}…`).start();

      try {
        const { environmentId } = await resolveIds(projectSlug, envName, cfg.teamId!);

        await api.post(`/environments/${environmentId}/secrets/bulk`, {
          secrets: entries,
        });

        writeLocalConfig({ project: projectSlug, environment: envName });

        spinner.succeed(`Pushed ${entries.length} secret(s) to ${chalk.bold(`${projectSlug}/${envName}`)}`);
        printSuccess("Done.");
      } catch (err) {
        spinner.fail("Push failed");
        handleApiError(err);
      }
    });
  return cmd;
}
