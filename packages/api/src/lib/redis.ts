import { Redis } from "ioredis";

import { logger } from "./logger.js";

const redisUrl = process.env["REDIS_URL"] ?? "redis://localhost:28082";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on("connect", () => logger.info("redis connected"));
redis.on("error", (err: Error) => logger.error({ err }, "redis error"));
redis.on("close", () => logger.warn("redis connection closed"));
