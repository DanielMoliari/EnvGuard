import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEditor, requireAdmin, requireTeamMember } from "../../middleware/rbac.js";
import * as projectsController from "./projects.controller.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/", requireTeamMember(), projectsController.listProjects);
router.post("/", requireEditor(), projectsController.createProject);
router.get("/:projectId", requireTeamMember(), projectsController.getProject);
router.patch("/:projectId", requireEditor(), projectsController.updateProject);
router.delete("/:projectId", requireAdmin(), projectsController.deleteProject);

export default router;
