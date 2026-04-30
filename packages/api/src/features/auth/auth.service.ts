import bcrypt from "bcrypt";

import { AppError } from "../../errors/AppError.js";
import { signAccessToken, createRefreshToken, rotateRefreshToken } from "../../middleware/authenticate.js";
import { hashToken } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";
import type { RegisterInput, LoginInput } from "./auth.validation.js";

const BCRYPT_ROUNDS = 12;

export async function registerUser(input: RegisterInput, _ip?: string) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw AppError.conflict("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const slug = input.email.split("@")[0]!.toLowerCase().replace(/[^a-z0-9]/g, "-");
  const uniqueSlug = `${slug}-${Date.now().toString(36)}`;

  const { newUser, team } = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: { email: input.email, name: input.name, passwordHash },
    });

    const team = await tx.team.create({
      data: { name: `${input.name}'s workspace`, slug: uniqueSlug },
    });

    await tx.teamMember.create({
      data: { userId: newUser.id, teamId: team.id, role: "ADMIN" },
    });

    return { newUser, team };
  });

  const accessToken = signAccessToken({ sub: newUser.id, email: newUser.email, name: newUser.name });
  const refreshToken = await createRefreshToken(newUser.id);

  return {
    user: { id: newUser.id, email: newUser.email, name: newUser.name, createdAt: newUser.createdAt },
    team: { id: team.id, slug: team.slug, name: team.name },
    accessToken,
    refreshToken,
  };
}

export async function loginUser(input: LoginInput, ip?: string) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Constant-time comparison even when user doesn't exist
  const hash = user?.passwordHash ?? "$2b$12$invalidhashfortimingnormalization";
  const valid = await bcrypt.compare(input.password, hash);

  if (!user || !valid) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const accessToken = signAccessToken({ sub: user.id, email: user.email, name: user.name });
  const refreshToken = await createRefreshToken(user.id);

  const membership = await prisma.teamMember.findFirst({
    where: { userId: user.id },
    orderBy: { joinedAt: "asc" },
    include: { team: { select: { id: true, slug: true, name: true } } },
  });

  if (membership) {
    await writeAuditLog(
      { teamId: membership.teamId, userId: user.id, action: "USER_LOGIN", resource: `user:${user.id}` },
      ip,
    );
  }

  return {
    user: { id: user.id, email: user.email, name: user.name },
    team: membership?.team ?? null,
    accessToken,
    refreshToken,
  };
}

export async function refreshTokens(rawToken: string) {
  const result = await rotateRefreshToken(rawToken);
  if (!result) {
    throw AppError.unauthorized("Invalid or expired refresh token");
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: result.userId } });

  const accessToken = signAccessToken({ sub: user.id, email: user.email, name: user.name });

  return { accessToken, refreshToken: result.newRefreshToken };
}

export async function logoutUser(rawToken: string, userId: string, ip?: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken), userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const membership = await prisma.teamMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    select: { teamId: true },
  });

  if (membership) {
    await writeAuditLog(
      { teamId: membership.teamId, userId, action: "USER_LOGOUT", resource: `user:${userId}` },
      ip,
    );
  }
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  const membership = await prisma.teamMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    include: { team: { select: { id: true, slug: true, name: true } } },
  });

  return { ...user, team: membership?.team ?? null };
}
