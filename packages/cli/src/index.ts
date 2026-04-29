import { Command } from "commander";

const program = new Command();

program
  .name("envguard")
  .description("Encrypted environment variable manager for development teams")
  .version("0.0.1");

program.parse(process.argv);
