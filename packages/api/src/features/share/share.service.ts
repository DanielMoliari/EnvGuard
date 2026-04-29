import bcrypt from "bcrypt";

import { AppError } from "../../errors/AppError.js";
import { decrypt } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";

const masterKey = () =>
  process.env["MASTER_ENCRYPTION_KEY"] ?? "dev-key-replace-in-production-32ch";

const APP_URL = process.env["API_BASE_URL"] ?? "http://localhost:3000";

export async function createShareLink(
  data: { environmentId: string; expiresIn: number; pin?: string; maxAccesses?: number },
  userId: string,
  ip?: string,
) {
  const env = await prisma.environment.findUnique({
    where: { id: data.environmentId },
    include: { project: { select: { teamId: true } } },
  });
  if (!env) throw AppError.notFound("Environment");

  const pinHash = data.pin ? await bcrypt.hash(data.pin, 10) : undefined;
  const expiresAt = new Date(Date.now() + data.expiresIn * 1000);

  const link = await prisma.shareLink.create({
    data: {
      environmentId: data.environmentId,
      createdBy: userId,
      pinHash,
      expiresAt,
      maxAccesses: data.maxAccesses,
    },
  });

  await writeAuditLog(
    {
      teamId: env.project.teamId,
      userId,
      action: "SHARE_LINK_CREATED",
      resource: `share:${link.id}`,
      details: { environmentId: data.environmentId, hasPin: !!data.pin },
    },
    ip,
  );

  return {
    url: `${APP_URL}/api/share/${link.token}`,
    token: link.token,
    expiresAt: link.expiresAt,
  };
}

export async function accessShareLink(token: string, pin?: string, ip?: string) {
  const link = await prisma.shareLink.findUnique({
    where: { token },
    include: { environment: { include: { project: { select: { teamId: true } } } } },
  });

  if (!link || link.revokedAt) throw AppError.notFound("Share link");

  if (link.expiresAt && link.expiresAt < new Date()) {
    throw AppError.gone("This share link has expired");
  }

  if (link.maxAccesses !== null && link.accessCount >= link.maxAccesses) {
    throw AppError.gone("This share link has reached its maximum number of accesses");
  }

  if (link.pinHash) {
    if (!pin) throw AppError.forbidden("A PIN is required to access this link");
    const pinValid = await bcrypt.compare(pin, link.pinHash);
    if (!pinValid) throw AppError.forbidden("Invalid PIN");
  }

  await prisma.shareLink.update({
    where: { id: link.id },
    data: { accessCount: { increment: 1 } },
  });

  const secrets = await prisma.secret.findMany({
    where: { environmentId: link.environmentId },
    orderBy: { key: "asc" },
  });

  await writeAuditLog(
    {
      teamId: link.environment.project.teamId,
      userId: link.createdBy,
      action: "SHARE_LINK_ACCESSED",
      resource: `share:${link.id}`,
      details: { accessCount: link.accessCount + 1 },
    },
    ip,
  );

  return {
    environment: { id: link.environment.id, name: link.environment.name },
    secrets: secrets.map((s) => ({
      key: s.key,
      value: decrypt(s.encryptedValue, s.iv, masterKey()),
    })),
  };
}

export async function revokeShareLink(linkId: string, userId: string, ip?: string) {
  const link = await prisma.shareLink.findFirst({
    where: { id: linkId, createdBy: userId, revokedAt: null },
    include: { environment: { include: { project: { select: { teamId: true } } } } },
  });
  if (!link) throw AppError.notFound("Share link");

  await prisma.shareLink.update({ where: { id: linkId }, data: { revokedAt: new Date() } });

  await writeAuditLog(
    {
      teamId: link.environment.project.teamId,
      userId,
      action: "SHARE_LINK_CREATED",
      resource: `share:${linkId}`,
    },
    ip,
  );
}
