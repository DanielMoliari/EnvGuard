import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin, requireTeamMember } from "../../middleware/rbac.js";
import * as teamsController from "./teams.controller.js";

const router = Router();
router.use(authenticate);

router.post("/", teamsController.createTeam);
router.get("/:teamId", requireTeamMember(), teamsController.getTeam);
router.get("/:teamId/members", requireTeamMember(), teamsController.getTeamMembers);
router.post("/:teamId/members", requireAdmin(), teamsController.inviteMember);
router.patch("/:teamId/members/:userId", requireAdmin(), teamsController.updateMemberRole);
router.delete("/:teamId/members/:userId", requireAdmin(), teamsController.removeMember);

export default router;
