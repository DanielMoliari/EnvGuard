import { AppError } from "../../errors/AppError.js";
import { generateToken, hashToken } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";

const TOKEN_PREFIX = "eg_";

export async function listTokens(userId: string) {
  return prisma.personalAccessToken.findMany({
    where: { userId, revokedAt: null },
    select: { id: true, name: true, lastUsedAt: true, expiresAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function createToken(
  userId: string,
  data: { name: string; expiresIn?: number },
  ip?: string,
) {
  const rawToken = TOKEN_PREFIX + generateToken(32);
  const expiresAt = data.expiresIn ? new Date(Date.now() + data.expiresIn * 1000) : undefined;

  const token = await prisma.personalAccessToken.create({
    data: { userId, name: data.name, tokenHash: hashToken(rawToken), expiresAt },
    select: { id: true, name: true, expiresAt: true, createdAt: true },
  });

  const membership = await prisma.teamMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    select: { teamId: true },
  });

  if (membership) {
    await writeAuditLog(
      { teamId: membership.teamId, userId, action: "TOKEN_CREATED", resource: `token:${token.id}`, details: { name: data.name } },
      ip,
    );
  }

  return { token: rawToken, meta: token };
}

export async function revokeToken(userId: string, tokenId: string, ip?: string) {
  const token = await prisma.personalAccessToken.findFirst({
    where: { id: tokenId, userId, revokedAt: null },
  });
  if (!token) throw AppError.notFound("Token");

  await prisma.personalAccessToken.update({
    where: { id: tokenId },
    data: { revokedAt: new Date() },
  });

  const membership = await prisma.teamMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    select: { teamId: true },
  });

  if (membership) {
    await writeAuditLog(
      { teamId: membership.teamId, userId, action: "TOKEN_REVOKED", resource: `token:${tokenId}` },
      ip,
    );
  }
}
