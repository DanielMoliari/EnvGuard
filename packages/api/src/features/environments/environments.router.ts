import { Router } from "express";
import { authenticateAny } from "../../middleware/authenticate.js";
import { requireEditor, requireAdmin } from "../../middleware/rbac.js";
import * as envController from "./environments.controller.js";

const router = Router({ mergeParams: true });
router.use(authenticateAny);

/**
 * @openapi
 * /projects/{projectId}/environments:
 *   post:
 *     summary: Create a custom environment
 *     tags: [Environments]
 *     parameters:
 *       - { name: projectId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string }
 *               order: { type: integer, minimum: 0 }
 *     responses:
 *       201:
 *         description: Environment created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Environment' }
 *       409: { description: Name already exists in this project }
 */
router.post("/", requireEditor(), envController.createEnvironment);

/**
 * @openapi
 * /projects/{projectId}/environments/{envId}:
 *   patch:
 *     summary: Rename or reorder an environment
 *     tags: [Environments]
 *     parameters:
 *       - { name: projectId, in: path, required: true, schema: { type: string } }
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               order: { type: integer }
 *     responses:
 *       200: { description: Updated environment }
 *       404: { description: Environment not found }
 *   delete:
 *     summary: Delete environment and all its secrets
 *     tags: [Environments]
 *     parameters:
 *       - { name: projectId, in: path, required: true, schema: { type: string } }
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Deleted }
 */
router.patch("/:envId", requireEditor(), envController.updateEnvironment);
router.delete("/:envId", requireAdmin(), envController.deleteEnvironment);

export default router;
