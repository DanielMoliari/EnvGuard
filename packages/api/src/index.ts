import "dotenv/config";

import app from "./app.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";

const PORT = parseInt(process.env["PORT"] ?? "64840", 10);

async function start() {
  try {
    await prisma.$connect();
    logger.info("database connected");

    await redis.ping();
    logger.info("redis connected");

    app.listen(PORT, () => {
      logger.info({ port: PORT }, `EnvGuard API running`);
    });
  } catch (err) {
    logger.error({ err }, "failed to start server");
    process.exit(1);
  }
}

process.on("SIGTERM", async () => {
  logger.info("SIGTERM received, shutting down");
  await prisma.$disconnect();
  redis.disconnect();
  process.exit(0);
});

await start();
