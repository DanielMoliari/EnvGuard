import type { NextFunction, Request, Response } from "express";
import type { InputJsonValue } from "../generated/prisma/runtime/library.js";

import type { AuditAction } from "../generated/prisma/index.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";

type AuditEntry = {
  teamId: string;
  userId: string;
  action: AuditAction;
  resource: string;
  details?: Record<string, unknown>;
};

export async function writeAuditLog(entry: AuditEntry, ip?: string): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        teamId: entry.teamId,
        userId: entry.userId,
        action: entry.action,
        resource: entry.resource,
        details: (entry.details ?? {}) as InputJsonValue,
        ...(ip !== undefined && { ip }),
      },
    });
  } catch (err) {
    logger.error({ err, entry }, "failed to write audit log");
  }
}

export function auditMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const ip =
    (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() ??
    req.socket.remoteAddress ??
    "unknown";

  req.auditIp = ip;
  next();
}

declare global {
  namespace Express {
    interface Request {
      auditIp?: string;
    }
  }
}
