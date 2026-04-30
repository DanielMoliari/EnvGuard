import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin, requireTeamMember } from "../../middleware/rbac.js";
import * as teamsController from "./teams.controller.js";

const router = Router();
router.use(authenticate);

/**
 * @openapi
 * /teams:
 *   post:
 *     summary: Create a new team
 *     tags: [Teams]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, slug]
 *             properties:
 *               name: { type: string }
 *               slug: { type: string, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' }
 *     responses:
 *       201:
 *         description: Team created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Team' }
 *       409: { description: Slug already taken }
 */
router.post("/", teamsController.createTeam);

/**
 * @openapi
 * /teams/{teamId}:
 *   get:
 *     summary: Get team details and members
 *     tags: [Teams]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Team with members
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Team'
 *                 - type: object
 *                   properties:
 *                     members:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/TeamMember' }
 *       403: { description: Not a team member }
 *       404: { description: Team not found }
 */
router.get("/:teamId", requireTeamMember(), teamsController.getTeam);

/**
 * @openapi
 * /teams/{teamId}/members:
 *   get:
 *     summary: List team members
 *     tags: [Teams]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Member list
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/TeamMember' }
 */
router.get("/:teamId/members", requireTeamMember(), teamsController.getTeamMembers);

/**
 * @openapi
 * /teams/{teamId}/members:
 *   post:
 *     summary: Invite a user to the team (ADMIN only)
 *     tags: [Teams]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, role]
 *             properties:
 *               email: { type: string, format: email }
 *               role: { type: string, enum: [ADMIN, EDITOR, VIEWER] }
 *     responses:
 *       201: { description: Member added }
 *       404: { description: User not found }
 *       409: { description: Already a member }
 */
router.post("/:teamId/members", requireAdmin(), teamsController.inviteMember);

/**
 * @openapi
 * /teams/{teamId}/members/{userId}:
 *   patch:
 *     summary: Change a member's role (ADMIN only)
 *     tags: [Teams]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *       - { name: userId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role]
 *             properties:
 *               role: { type: string, enum: [ADMIN, EDITOR, VIEWER] }
 *     responses:
 *       200: { description: Role updated }
 *       404: { description: Member not found }
 *   delete:
 *     summary: Remove a member from the team (ADMIN only)
 *     tags: [Teams]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *       - { name: userId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Member removed }
 *       404: { description: Member not found }
 */
router.patch("/:teamId/members/:userId", requireAdmin(), teamsController.updateMemberRole);
router.delete("/:teamId/members/:userId", requireAdmin(), teamsController.removeMember);

export default router;
