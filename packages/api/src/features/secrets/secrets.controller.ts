import type { NextFunction, Request, Response } from "express";
import { listSecretsSchema, createSecretSchema, updateSecretSchema, secretParamsSchema, bulkImportSchema } from "./secrets.validation.js";
import * as secretsService from "./secrets.service.js";

export async function listSecrets(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = listSecretsSchema.parse({ params: req.params });
    const secrets = await secretsService.listSecrets(params.envId);
    res.json({ secrets });
  } catch (err) { next(err); }
}

export async function createSecret(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = createSecretSchema.parse({ body: req.body, params: req.params });
    const secret = await secretsService.createSecret(params.envId, body, req.user!.id, req.auditIp);
    res.status(201).json(secret);
  } catch (err) { next(err); }
}

export async function updateSecret(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = updateSecretSchema.parse({ body: req.body, params: req.params });
    const secret = await secretsService.updateSecret(params.envId, params.secretId, body.value, req.user!.id, req.auditIp);
    res.json(secret);
  } catch (err) { next(err); }
}

export async function deleteSecret(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = secretParamsSchema.parse({ params: req.params });
    await secretsService.deleteSecret(params.envId, params.secretId, req.user!.id, req.auditIp);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function getSecretVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = secretParamsSchema.parse({ params: req.params });
    const versions = await secretsService.getSecretVersions(params.envId, params.secretId);
    res.json({ versions });
  } catch (err) { next(err); }
}

export async function bulkImport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params, body } = bulkImportSchema.parse({ params: req.params, body: req.body });
    const result = await secretsService.bulkUpsertSecrets(params.envId, body.secrets, req.user!.id, req.auditIp);
    res.status(201).json(result);
  } catch (err) { next(err); }
}
