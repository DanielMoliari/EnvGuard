import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import * as tokensController from "./tokens.controller.js";

const router = Router();
router.use(authenticate);

/**
 * @openapi
 * /tokens:
 *   get:
 *     summary: List personal access tokens (no raw values)
 *     tags: [Tokens]
 *     responses:
 *       200:
 *         description: Token list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 tokens:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/TokenMeta' }
 *   post:
 *     summary: Create a personal access token (raw value returned once only)
 *     tags: [Tokens]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string }
 *               expiresIn: { type: integer, description: Expiry in seconds. Omit for no expiry. }
 *     responses:
 *       201:
 *         description: Token created — raw value shown once
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token: { type: string, description: 'eg_<hex> — store this, it is never shown again' }
 *                 meta: { $ref: '#/components/schemas/TokenMeta' }
 */
router.get("/", tokensController.listTokens);
router.post("/", tokensController.createToken);

/**
 * @openapi
 * /tokens/{tokenId}:
 *   delete:
 *     summary: Revoke a personal access token immediately
 *     tags: [Tokens]
 *     parameters:
 *       - { name: tokenId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Token revoked }
 *       404: { description: Token not found }
 */
router.delete("/:tokenId", tokensController.revokeToken);

export default router;
