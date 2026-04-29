import type { NextFunction, Request, Response } from "express";

import type { TeamRole } from "../generated/prisma/index.js";
import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

const ROLE_WEIGHT: Record<TeamRole, number> = {
  ADMIN: 3,
  EDITOR: 2,
  VIEWER: 1,
};

export function requireRole(minimumRole: TeamRole) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const userId = req.user?.id;
    const teamId = req.params["teamId"];

    if (!userId || !teamId) {
      return next(AppError.forbidden());
    }

    try {
      const membership = await prisma.teamMember.findUnique({
        where: { userId_teamId: { userId, teamId } },
      });

      if (!membership) {
        return next(AppError.forbidden());
      }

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
