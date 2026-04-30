import { Router } from "express";
import { authenticateAny } from "../../middleware/authenticate.js";
import { requireEditor, requireAdmin, requireTeamMember } from "../../middleware/rbac.js";
import * as secretsController from "./secrets.controller.js";

const router = Router({ mergeParams: true });
router.use(authenticateAny);

/**
 * @openapi
 * /environments/{envId}/secrets:
 *   get:
 *     summary: List all secrets (values decrypted)
 *     tags: [Secrets]
 *     parameters:
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Decrypted secret list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 secrets:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Secret' }
 *   post:
 *     summary: Create a new secret
 *     tags: [Secrets]
 *     parameters:
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [key, value]
 *             properties:
 *               key: { type: string, pattern: '^[A-Z][A-Z0-9_]*$' }
 *               value: { type: string }
 *     responses:
 *       201: { description: Secret created }
 *       409: { description: Key already exists }
 */
router.get("/", requireTeamMember(), secretsController.listSecrets);
router.post("/", requireEditor(), secretsController.createSecret);

/**
 * @openapi
 * /environments/{envId}/secrets/bulk:
 *   post:
 *     summary: Bulk upsert secrets (create or update up to 500 secrets)
 *     tags: [Secrets]
 *     parameters:
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [secrets]
 *             properties:
 *               secrets:
 *                 type: array
 *                 maxItems: 500
 *                 items:
 *                   type: object
 *                   required: [key, value]
 *                   properties:
 *                     key: { type: string }
 *                     value: { type: string }
 *     responses:
 *       201:
 *         description: Secrets upserted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 count: { type: integer }
 */
router.post("/bulk", requireEditor(), secretsController.bulkImport);

/**
 * @openapi
 * /environments/{envId}/secrets/{secretId}:
 *   put:
 *     summary: Update a secret value (creates version history entry)
 *     tags: [Secrets]
 *     parameters:
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *       - { name: secretId, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [value]
 *             properties:
 *               value: { type: string }
 *     responses:
 *       200: { description: Secret updated }
 *       404: { description: Secret not found }
 *   delete:
 *     summary: Delete a secret and its version history
 *     tags: [Secrets]
 *     parameters:
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *       - { name: secretId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Deleted }
 */
router.put("/:secretId", requireEditor(), secretsController.updateSecret);
router.delete("/:secretId", requireAdmin(), secretsController.deleteSecret);

/**
 * @openapi
 * /environments/{envId}/secrets/{secretId}/versions:
 *   get:
 *     summary: Get version history for a secret
 *     tags: [Secrets]
 *     parameters:
 *       - { name: envId, in: path, required: true, schema: { type: string } }
 *       - { name: secretId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Version history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 versions:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/SecretVersion' }
 */
router.get("/:secretId/versions", requireTeamMember(), secretsController.getSecretVersions);

export default router;
