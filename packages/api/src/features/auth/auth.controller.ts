import type { NextFunction, Request, Response } from "express";

import { registerSchema, loginSchema, refreshSchema, logoutSchema } from "./auth.validation.js";
import * as authService from "./auth.service.js";

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = registerSchema.parse({ body: req.body });
    const result = await authService.registerUser(body, req.auditIp);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = loginSchema.parse({ body: req.body });
    const result = await authService.loginUser(body, req.auditIp);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = refreshSchema.parse({ body: req.body });
    const result = await authService.refreshTokens(body.refreshToken);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = logoutSchema.parse({ body: req.body });
    await authService.logoutUser(body.refreshToken, req.user!.id, req.auditIp);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.getMe(req.user!.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
}
