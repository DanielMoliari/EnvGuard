import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

import { AppError } from "../errors/AppError.js";
import { generateToken, hashToken } from "../lib/crypto.js";
import { prisma } from "../lib/prisma.js";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  type: "access";
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} environment variable is required`);
  return value;
}

const JWT_SECRET = requireEnv("JWT_SECRET");

const ACCESS_EXPIRES_IN = process.env["JWT_ACCESS_EXPIRES_IN"] ?? "15m";
const REFRESH_EXPIRES_IN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function signAccessToken(payload: Omit<AccessTokenPayload, "type">): string {
  return jwt.sign({ ...payload, type: "access" }, JWT_SECRET, {
    expiresIn: ACCESS_EXPIRES_IN,
  } as jwt.SignOptions);
}

export async function createRefreshToken(userId: string): Promise<string> {
  const raw = generateToken(32);
  const expiresAt = new Date(Date.now() + REFRESH_EXPIRES_IN_MS);

  await prisma.refreshToken.create({
    data: { userId, tokenHash: hashToken(raw), expiresAt },
  });

  return raw;
}

export async function rotateRefreshToken(
  rawToken: string,
): Promise<{ userId: string; newRefreshToken: string } | null> {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: true },
  });

  // revokedAt being set on a presented token means it was already rotated — possible replay or theft
  if (!record || record.revokedAt || record.expiresAt < new Date()) {
    return null;
  }

  await prisma.refreshToken.update({
    where: { id: record.id },
    data: { revokedAt: new Date() },
  });

  const newRaw = generateToken(32);
  const expiresAt = new Date(Date.now() + REFRESH_EXPIRES_IN_MS);
  await prisma.refreshToken.create({
    data: { userId: record.userId, tokenHash: hashToken(newRaw), expiresAt },
  });

  return { userId: record.userId, newRefreshToken: newRaw };
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers["authorization"];
  if (!authHeader?.startsWith("Bearer ")) {
    return next(AppError.unauthorized());
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET) as AccessTokenPayload;
    if (payload.type !== "access") throw new Error("wrong token type");
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    next();
  } catch {
    next(AppError.unauthorized("Invalid or expired token"));
  }
}

export async function authenticateWithPat(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers["authorization"];
  if (!authHeader?.startsWith("Bearer ")) {
    return next(AppError.unauthorized());
  }

  const raw = authHeader.slice(7);

  try {
    const pat = await prisma.personalAccessToken.findUnique({
      where: { tokenHash: hashToken(raw) },
      include: { user: true },
    });

    if (!pat || pat.revokedAt || (pat.expiresAt && pat.expiresAt < new Date())) {
      return next(AppError.unauthorized("Invalid or expired token"));
    }

    await prisma.personalAccessToken.update({
      where: { id: pat.id },
      data: { lastUsedAt: new Date() },
    });

    req.user = { id: pat.user.id, email: pat.user.email, name: pat.user.name };
    next();
  } catch (err) {
    next(err);
  }
}

export function authenticateAny(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers["authorization"];
  if (!authHeader?.startsWith("Bearer ")) {
    return next(AppError.unauthorized());
  }

  const token = authHeader.slice(7);

  // Try JWT first
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AccessTokenPayload;
    if (payload.type === "access") {
      req.user = { id: payload.sub, email: payload.email, name: payload.name };
      return next();
    }
  } catch {
    // Not a valid JWT — fall through to PAT check
  }

  // Try PAT
  authenticateWithPat(req, res, next);
}
