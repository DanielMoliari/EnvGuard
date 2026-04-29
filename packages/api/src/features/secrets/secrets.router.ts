import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEditor, requireAdmin, requireTeamMember } from "../../middleware/rbac.js";
import * as secretsController from "./secrets.controller.js";

const router = Router({ mergeParams: true });
router.use(authenticate);

router.get("/", requireTeamMember(), secretsController.listSecrets);
router.post("/", requireEditor(), secretsController.createSecret);
router.post("/bulk", requireEditor(), secretsController.bulkImport);
router.put("/:secretId", requireEditor(), secretsController.updateSecret);
router.delete("/:secretId", requireAdmin(), secretsController.deleteSecret);
router.get("/:secretId/versions", requireTeamMember(), secretsController.getSecretVersions);

export default router;
