import type { NextFunction, Request, Response } from "express";

import { auditLogQuerySchema } from "./audit.validation.js";
import * as auditService from "./audit.service.js";

export async function getAuditLog(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params, query } = auditLogQuerySchema.parse({
      params: req.params,
      query: req.query,
    });
    const result = await auditService.getAuditLog({ ...params, ...query });
    res.json(result);
  } catch (err) {
    next(err);
  }
}
