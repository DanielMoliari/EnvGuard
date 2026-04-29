import type { TeamRole } from "../generated/prisma/index.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
      };
      teamMembership?: {
        teamId: string;
        role: TeamRole;
      };
    }
  }
}

export {};
