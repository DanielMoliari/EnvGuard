import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { requireTeamMember } from "../../middleware/rbac.js";
import * as auditController from "./audit.controller.js";

const router = Router({ mergeParams: true });
router.use(authenticate);

router.get("/", requireTeamMember(), auditController.getAuditLog);

export default router;
