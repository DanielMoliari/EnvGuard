import { Command } from "commander";
import { join } from "path";
import ora from "ora";
import chalk from "chalk";
import { api, handleApiError } from "../lib/api.js";
import { readConfig, isAuthenticated } from "../lib/config.js";
import { writeDotEnvFile, readDotEnvFile } from "../lib/dotenv.js";
import { resolveProject, resolveEnvironment, writeLocalConfig } from "../lib/project.js";
import { printError, printSuccess, printWarn, c, maskValue } from "../lib/output.js";
import { confirm } from "../lib/prompt.js";

interface Project { id: string; name: string; slug: string }
interface Environment { id: string; name: string }
interface Secret { key: string; value?: string }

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

export function pullCommand(): Command {
  const cmd = new Command("pull");
  cmd
    .description("Pull secrets from the server into a local .env file")
    .argument("[project]", "Project slug or name")
    .option("--env <environment>", "Target environment (e.g. dev, staging, prod)")
    .option("--output <file>", "Output file path (default: .env)", ".env")
    .option("--overwrite", "Overwrite existing .env without confirmation")
    .action(async (argProject: string | undefined, opts: { env?: string; output: string; overwrite?: boolean }) => {
      if (!isAuthenticated()) {
        printError("Not authenticated. Run `envguard login` first.");
        process.exit(1);
      }

      const projectSlug = resolveProject(argProject);
      const envName = resolveEnvironment(opts.env);

      if (!projectSlug) {
        printError("No project specified. Use `envguard pull <project>` or add a .envguard.json.");
        process.exit(1);
      }
      if (!envName) {
        printError("No environment specified. Use --env <name> or add \"environment\" to .envguard.json.");
        process.exit(1);
      }

      const cfg = readConfig();
      const outputPath = join(process.cwd(), opts.output);

      const spinner = ora(`Pulling ${c.key(envName)} from ${chalk.bold(projectSlug)}…`).start();

      try {
        const { projectId: _projectId, environmentId } = await resolveIds(projectSlug, envName, cfg.teamId!);
        const secrets = await api.get<Secret[]>(`/environments/${environmentId}/secrets`);
        spinner.stop();

        if (secrets.length === 0) {
          printWarn(`No secrets in ${envName} — writing empty .env`);
        }

        const existingEntries = readDotEnvFile(outputPath);
        if (existingEntries.length > 0 && !opts.overwrite) {
          const ok = await confirm(`${chalk.bold(opts.output)} already exists. Overwrite?`);
          if (!ok) {
            console.log(chalk.dim("Aborted."));
            return;
          }
        }

        writeDotEnvFile(outputPath, secrets.map((s) => ({ key: s.key, value: s.value ?? "" })));

        // Save defaults for next run
        writeLocalConfig({ project: projectSlug, environment: envName });

        console.log();
        console.log(chalk.bold(`  Pulled ${secrets.length} secret(s) → ${opts.output}`));
        console.log();
        for (const s of secrets) {
          console.log(`  ${c.key(s.key.padEnd(32))} ${maskValue(s.value ?? "")}`);
        }
        console.log();
        printSuccess(`Wrote ${chalk.bold(opts.output)}`);
      } catch (err) {
        spinner.fail("Pull failed");
        handleApiError(err);
      }
    });
  return cmd;
}
