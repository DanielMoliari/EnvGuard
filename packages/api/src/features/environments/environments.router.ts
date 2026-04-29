import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEditor, requireAdmin } from "../../middleware/rbac.js";
import * as envController from "./environments.controller.js";

const router = Router({ mergeParams: true });
router.use(authenticate);

router.post("/", requireEditor(), envController.createEnvironment);
router.patch("/:envId", requireEditor(), envController.updateEnvironment);
router.delete("/:envId", requireAdmin(), envController.deleteEnvironment);

export default router;
