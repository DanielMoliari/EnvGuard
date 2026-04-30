import type { NextFunction, Request, Response } from "express";

import type { TeamRole } from "../generated/prisma/index.js";
import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

const ROLE_WEIGHT: Record<TeamRole, number> = {
  ADMIN: 3,
  EDITOR: 2,
  VIEWER: 1,
};

async function resolveTeamId(req: Request): Promise<string | null> {
  // Direct: /teams/:teamId/...
  if (req.params["teamId"]) return req.params["teamId"]!;

  // Indirect via project: /projects/:projectId/environments
  if (req.params["projectId"]) {
    const project = await prisma.project.findUnique({
      where: { id: req.params["projectId"] },
      select: { teamId: true },
    });
    if (project) {
      req.params["teamId"] = project.teamId;
      return project.teamId;
    }
  }

  // Indirect via environment: /environments/:envId/secrets
  if (req.params["envId"]) {
    const env = await prisma.environment.findUnique({
      where: { id: req.params["envId"] },
      include: { project: { select: { teamId: true } } },
    });
    if (env) {
      req.params["teamId"] = env.project.teamId;
      return env.project.teamId;
    }
  }

  return null;
}

export function requireRole(minimumRole: TeamRole) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const userId = req.user?.id;
    if (!userId) return next(AppError.forbidden());

    try {
      const teamId = await resolveTeamId(req);
      if (!teamId) return next(AppError.forbidden());

      const membership = await prisma.teamMember.findUnique({
        where: { userId_teamId: { userId, teamId } },
      });

      if (!membership) return next(AppError.forbidden());

      if (ROLE_WEIGHT[membership.role] < ROLE_WEIGHT[minimumRole]) {
        return next(AppError.forbidden(`This action requires ${minimumRole} role or higher`));
      }

      req.teamMembership = { teamId, role: membership.role };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireTeamMember() {
  return requireRole("VIEWER");
}

export function requireEditor() {
  return requireRole("EDITOR");
}

export function requireAdmin() {
  return requireRole("ADMIN");
}
