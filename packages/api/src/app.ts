import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

import { errorHandler } from "./middleware/errorHandler.js";
import { auditMiddleware } from "./middleware/auditLogger.js";
import { apiRateLimiter } from "./middleware/rateLimiter.js";
import { logger } from "./lib/logger.js";
import apiRouter from "./routes/index.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env["CORS_ORIGIN"] ?? "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  pinoHttp({
    logger,
    redact: ["req.headers.authorization"],
    customLogLevel: (_req: express.Request, res: express.Response) =>
      res.statusCode >= 500 ? "error" : "info",
  }),
);

app.use(auditMiddleware);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", version: process.env["npm_package_version"] ?? "0.0.1" });
});

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "EnvGuard API",
      version: "0.1.0",
      description: "Encrypted environment variable manager — REST API",
    },
    servers: [{ url: "/api" }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ["./src/features/**/*.router.ts"],
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/api-docs.json", (_req, res) => res.json(swaggerSpec));

app.use("/api", apiRateLimiter, apiRouter);

app.use((_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
});

app.use(errorHandler);

export default app;
