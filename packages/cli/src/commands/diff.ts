import { Command } from "commander";
import ora from "ora";
import chalk from "chalk";
import { api, handleApiError } from "../lib/api.js";
import { readConfig, isAuthenticated } from "../lib/config.js";
import { diffEnvs } from "../lib/dotenv.js";
import { resolveProject } from "../lib/project.js";
import { printError, maskValue, c } from "../lib/output.js";

interface Project { id: string; name: string; slug: string }
interface Environment { id: string; name: string }
interface Secret { key: string; value?: string }

async function fetchSecrets(environmentId: string): Promise<Secret[]> {
  return api.get<Secret[]>(`/environments/${environmentId}/secrets`);
}

async function resolveEnvId(
  projectId: string,
  envName: string,
): Promise<Environment> {
  const detail = await api.get<{ environments: Environment[] }>(`/projects/${projectId}`);
  const env = detail.environments.find((e) => e.name.toLowerCase() === envName.toLowerCase());
  if (!env) {
    const available = detail.environments.map((e) => e.name).join(", ");
    throw new Error(`Environment "${envName}" not found. Available: ${available}`);
  }
  return env;
}

export function diffCommand(): Command {
  const cmd = new Command("diff");
  cmd
    .description("Show diff between two environments")
    .argument("[project]", "Project slug or name")
    .option("--from <env>", "Source environment")
    .option("--to <env>", "Target environment")
    .option("--show-values", "Show actual values instead of masked output")
    .action(async (
      argProject: string | undefined,
      opts: { from?: string; to?: string; showValues?: boolean },
    ) => {
      if (!isAuthenticated()) {
        printError("Not authenticated. Run `envguard login` first.");
        process.exit(1);
      }

      const projectSlug = resolveProject(argProject);
      if (!projectSlug) {
        printError("No project specified. Use `envguard diff <project>` or add a .envguard.json.");
        process.exit(1);
      }
      if (!opts.from || !opts.to) {
        printError("Both --from and --to are required. Example: envguard diff my-app --from=dev --to=prod");
        process.exit(1);
      }

      const cfg = readConfig();
      const spinner = ora(`Comparing ${chalk.bold(opts.from)} → ${chalk.bold(opts.to)}…`).start();

      try {
        const projects = await api.get<Project[]>(`/teams/${cfg.teamId}/projects`);
        const project = projects.find((p) => p.slug === projectSlug || p.name === projectSlug);
        if (!project) throw new Error(`Project "${projectSlug}" not found.`);

        const [fromEnv, toEnv] = await Promise.all([
          resolveEnvId(project.id, opts.from),
          resolveEnvId(project.id, opts.to),
        ]);

        const [fromSecrets, toSecrets] = await Promise.all([
          fetchSecrets(fromEnv.id),
          fetchSecrets(toEnv.id),
        ]);

        spinner.stop();

        const { added, removed, changed, unchanged } = diffEnvs(
          fromSecrets.map((s) => ({ key: s.key, value: s.value ?? "" })),
          toSecrets.map((s) => ({ key: s.key, value: s.value ?? "" })),
        );

        const total = added.length + removed.length + changed.length;

        console.log();
        console.log(
          `  ${chalk.bold(project.name)}  ${chalk.dim(opts.from)} ${chalk.dim("→")} ${chalk.bold(opts.to)}`,
        );
        console.log(
          `  ${chalk.green(`+${added.length} added`)}  ${chalk.red(`-${removed.length} removed`)}  ${chalk.yellow(`~${changed.length} changed`)}  ${chalk.dim(`${unchanged.length} unchanged`)}`,
        );
        console.log();

        if (total === 0) {
          console.log(chalk.dim("  Environments are identical."));
          console.log();
          return;
        }

        const show = (val: string) => (opts.showValues ? c.value(val) : maskValue(val));

        for (const e of added) {
          console.log(`${chalk.green("+")} ${c.key(e.key.padEnd(32))} ${show(e.value)}`);
        }
        for (const e of removed) {
          console.log(`${chalk.red("-")} ${c.key(e.key.padEnd(32))} ${show(e.value)}`);
        }
        for (const e of changed) {
          console.log(`${chalk.yellow("~")} ${c.key(e.key.padEnd(32))} ${show(e.from)} ${chalk.dim("→")} ${show(e.to)}`);
        }

        console.log();
        console.log(chalk.dim(`  ${total} difference(s) between ${opts.from} and ${opts.to}`));
        console.log();
      } catch (err) {
        spinner.fail("Diff failed");
        handleApiError(err);
      }
    });
  return cmd;
}
