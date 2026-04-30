import { Command } from "commander";
import ora from "ora";
import chalk from "chalk";
import { api, handleApiError } from "../lib/api.js";
import { writeConfig, readConfig } from "../lib/config.js";
import { printSuccess, printInfo } from "../lib/output.js";
import { input, password } from "../lib/prompt.js";

interface AuthResponse {
  user: { id: string; email: string; name: string };
  team: { id: string; slug: string; name: string };
  accessToken: string;
}

export function loginCommand(): Command {
  const cmd = new Command("login");
  cmd
    .description("Authenticate with EnvGuard")
    .option("--token <pat>", "authenticate with a Personal Access Token")
    .option("--url <url>", "EnvGuard server URL (default: http://localhost:64840)")
    .action(async (opts: { token?: string; url?: string }) => {
      try {
        if (opts.url) writeConfig({ apiUrl: opts.url });

        if (opts.token) {
          await loginWithPat(opts.token);
        } else {
          await loginInteractive();
        }
      } catch (err) {
        handleApiError(err);
      }
    });
  return cmd;
}

async function loginWithPat(token: string): Promise<void> {
  const spinner = ora("Verifying token…").start();
  try {
    writeConfig({ token });
    const me = await api.get<{
      id: string;
      email: string;
      name: string;
      team: { id: string; slug: string; name: string } | null;
    }>("/auth/me");
    if (!me.team) throw new Error("No team associated with this account");
    writeConfig({
      token,
      userId: me.id,
      userEmail: me.email,
      userName: me.name,
      teamId: me.team.id,
      teamSlug: me.team.slug,
    });
    spinner.succeed(`Authenticated as ${chalk.bold(me.name)} (${me.email})`);
  } catch (err) {
    spinner.fail("Token verification failed");
    throw err;
  }
}

async function loginInteractive(): Promise<void> {
  const cfg = readConfig();
  printInfo(`Connecting to ${chalk.bold(cfg.apiUrl)}`);
  console.log();

  const email = await input("Email:");
  const pwd = await password("Password:");
  console.log();

  const spinner = ora("Signing in…").start();
  try {
    const res = await api.post<AuthResponse>("/auth/login", { email, password: pwd }, false);
    writeConfig({
      token: res.accessToken,
      userId: res.user.id,
      userEmail: res.user.email,
      userName: res.user.name,
      teamId: res.team.id,
      teamSlug: res.team.slug,
    });
    spinner.succeed(`Authenticated as ${chalk.bold(res.user.name)} (${res.user.email})`);
    printSuccess(`Team: ${chalk.bold(res.team.name)}`);
    console.log();
    printInfo(`Run ${chalk.cyan("envguard projects")} to see your projects.`);
  } catch (err) {
    spinner.fail("Authentication failed");
    throw err;
  }
}
