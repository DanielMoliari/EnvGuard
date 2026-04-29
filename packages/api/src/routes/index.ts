import { Router } from "express";

import authRouter from "../features/auth/auth.router.js";
import teamsRouter from "../features/teams/teams.router.js";
import projectsRouter from "../features/projects/projects.router.js";
import environmentsRouter from "../features/environments/environments.router.js";
import secretsRouter from "../features/secrets/secrets.router.js";
import auditRouter from "../features/audit/audit.router.js";
import tokensRouter from "../features/tokens/tokens.router.js";
import shareRouter from "../features/share/share.router.js";

const router = Router();

router.use("/auth", authRouter);
router.use("/teams", teamsRouter);
router.use("/teams/:teamId/projects", projectsRouter);
router.use("/teams/:teamId/audit-log", auditRouter);
router.use("/projects/:projectId/environments", environmentsRouter);
router.use("/environments/:envId/secrets", secretsRouter);
router.use("/tokens", tokensRouter);
router.use("/share-links", shareRouter);
router.use("/share", shareRouter);

export default router;
