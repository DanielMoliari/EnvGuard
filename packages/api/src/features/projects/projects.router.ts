import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEditor, requireAdmin, requireTeamMember } from "../../middleware/rbac.js";
import * as projectsController from "./projects.controller.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

/**
 * @openapi
 * /teams/{teamId}/projects:
 *   get:
 *     summary: List all projects for a team
 *     tags: [Projects]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Project list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 projects:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/ProjectSummary' }
 *   post:
 *     summary: Create a project (auto-creates development/staging/production environments)
 *     tags: [Projects]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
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
 *         description: Project created with default environments
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Project' }
 *       409: { description: Slug already exists in this team }
 */
router.get("/", requireTeamMember(), projectsController.listProjects);
router.post("/", requireEditor(), projectsController.createProject);

/**
 * @openapi
 * /teams/{teamId}/projects/{projectId}:
 *   get:
 *     summary: Get project with environments
 *     tags: [Projects]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *       - { name: projectId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Project detail
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Project' }
 *       404: { description: Project not found }
 *   patch:
 *     summary: Update project name or slug
 *     tags: [Projects]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *       - { name: projectId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               slug: { type: string }
 *     responses:
 *       200: { description: Updated project }
 *   delete:
 *     summary: Delete project and all its data
 *     tags: [Projects]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *       - { name: projectId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Deleted }
 */
router.get("/:projectId", requireTeamMember(), projectsController.getProject);
router.patch("/:projectId", requireEditor(), projectsController.updateProject);
router.delete("/:projectId", requireAdmin(), projectsController.deleteProject);

export default router;
