import type { NextFunction, Request, Response } from "express";
import { createEnvironmentSchema, updateEnvironmentSchema, envParamsSchema } from "./environments.validation.js";
import * as envService from "./environments.service.js";

export async function createEnvironment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = createEnvironmentSchema.parse({ body: req.body, params: req.params });
    const env = await envService.createEnvironment(params.projectId, body, req.user!.id, req.auditIp);
    res.status(201).json(env);
  } catch (err) { next(err); }
}

export async function updateEnvironment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = updateEnvironmentSchema.parse({ body: req.body, params: req.params });
    const env = await envService.updateEnvironment(params.projectId, params.envId, body, req.user!.id, req.auditIp);
    res.json(env);
  } catch (err) { next(err); }
}

export async function deleteEnvironment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = envParamsSchema.parse({ params: req.params });
    await envService.deleteEnvironment(params.projectId, params.envId, req.user!.id, req.auditIp);
    res.status(204).send();
  } catch (err) { next(err); }
}
