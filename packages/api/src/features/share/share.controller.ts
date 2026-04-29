import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import { createShareLinkSchema, accessShareLinkSchema, revokeLinkSchema } from "./share.validation.js";
import * as shareService from "./share.service.js";

export async function createShareLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = createShareLinkSchema.parse({ body: req.body });
    const result = await shareService.createShareLink(body, req.user!.id, req.auditIp);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function accessShareLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params, body } = accessShareLinkSchema.parse({ params: req.params, body: req.body });
    const result = await shareService.accessShareLink(params.token, body.pin, req.auditIp);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function revokeShareLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = revokeLinkSchema.parse({ params: req.params });
    await shareService.revokeShareLink(params.linkId, req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function listShareLinks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { environmentId } = z.object({ environmentId: z.string().cuid() }).parse(req.query);
    const links = await shareService.listShareLinks(environmentId, req.user!.id);
    res.json(links);
  } catch (err) {
    next(err);
  }
}
