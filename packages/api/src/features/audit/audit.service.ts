import { prisma } from "../../lib/prisma.js";
import type { AuditAction } from "../../generated/prisma/index.js";

interface AuditQuery {
  teamId: string;
  userId?: string;
  action?: AuditAction;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

export async function getAuditLog(query: AuditQuery) {
  const where = {
    teamId: query.teamId,
    ...(query.userId && { userId: query.userId }),
    ...(query.action && { action: query.action }),
    ...((query.from ?? query.to) && {
      createdAt: {
        ...(query.from && { gte: new Date(query.from) }),
        ...(query.to && { lte: new Date(query.to) }),
      },
    }),
  };

  const skip = (query.page - 1) * query.limit;

  const [entries, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: query.limit,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    entries: entries.map((e) => ({
      id: e.id,
      action: e.action,
      resource: e.resource,
      details: e.details,
      ip: e.ip,
      createdAt: e.createdAt,
      user: e.user,
    })),
    total,
    page: query.page,
    totalPages: Math.ceil(total / query.limit),
  };
}
