import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { createTokenSchema } from "./tokens.validation.js";
import * as tokensService from "./tokens.service.js";

export async function listTokens(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tokens = await tokensService.listTokens(req.user!.id);
    res.json({ tokens });
  } catch (err) { next(err); }
}

export async function createToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = createTokenSchema.parse({ body: req.body });
    const result = await tokensService.createToken(req.user!.id, body, req.auditIp);
    res.status(201).json(result);
  } catch (err) { next(err); }
}

export async function revokeToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tokenId = z.string().cuid().parse(req.params["tokenId"]);
    await tokensService.revokeToken(req.user!.id, tokenId, req.auditIp);
    res.status(204).send();
  } catch (err) { next(err); }
}
