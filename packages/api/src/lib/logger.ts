import pino from "pino";

const isDev = process.env["NODE_ENV"] !== "production";

export const logger = isDev
  ? pino({
      level: process.env["LOG_LEVEL"] ?? "debug",
      transport: { target: "pino-pretty", options: { colorize: true, ignore: "pid,hostname" } },
    })
  : pino({
      level: process.env["LOG_LEVEL"] ?? "info",
    });
