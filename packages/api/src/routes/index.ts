import type { NextFunction, Request, Response } from "express";
import { Router } from "express";

import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin, requireEditor, requireTeamMember } from "../middleware/rbac.js";
import { prisma } from "../lib/prisma.js";
import authRouter from "../features/auth/auth.router.js";
import teamsRouter from "../features/teams/teams.router.js";
import projectsRouter from "../features/projects/projects.router.js";
import environmentsRouter from "../features/environments/environments.router.js";
import secretsRouter from "../features/secrets/secrets.router.js";
import auditRouter from "../features/audit/audit.router.js";
import tokensRouter from "../features/tokens/tokens.router.js";
import { shareLinksRouter, sharePublicRouter } from "../features/share/share.router.js";
import * as projectsController from "../features/projects/projects.controller.js";

// RBAC reads req.params.teamId, but standalone /projects/:projectId routes don't carry it in the URL
async function resolveTeamFromProject(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const projectId = req.params["projectId"];
    if (!projectId) return next();
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { teamId: true } });
    if (project) req.params["teamId"] = project.teamId;
    next();
  } catch (err) {
    next(err);
  }
}

const router = Router();

router.use("/auth", authRouter);
router.use("/teams", teamsRouter);
router.use("/teams/:teamId/projects", projectsRouter);
router.use("/teams/:teamId/audit-log", auditRouter);
router.use("/projects/:projectId/environments", environmentsRouter);
router.use("/environments/:envId/secrets", secretsRouter);
router.use("/tokens", tokensRouter);
router.use("/share-links", shareLinksRouter);
router.use("/share", sharePublicRouter);

// Standalone project routes (resolve team from project)
router.get("/projects/:projectId", authenticate, resolveTeamFromProject, requireTeamMember(), projectsController.getProject);
router.patch("/projects/:projectId", authenticate, resolveTeamFromProject, requireEditor(), projectsController.updateProject);
router.delete("/projects/:projectId", authenticate, resolveTeamFromProject, requireAdmin(), projectsController.deleteProject);

export default router;
