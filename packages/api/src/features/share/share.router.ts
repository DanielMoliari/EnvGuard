import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { shareLinkRateLimiter } from "../../middleware/rateLimiter.js";
import * as shareController from "./share.controller.js";

/**
 * @openapi
 * /share-links:
 *   get:
 *     summary: List share links for an environment
 *     tags: [Share Links]
 *     parameters:
 *       - { name: environmentId, in: query, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Share link list
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/ShareLink' }
 *   post:
 *     summary: Create a shareable PIN-protected time-limited link
 *     tags: [Share Links]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [environmentId]
 *             properties:
 *               environmentId: { type: string }
 *               expiresIn: { type: integer, default: 86400, description: Seconds until expiry }
 *               pin: { type: string, pattern: '^\d{4,8}$', description: Optional 4–8 digit PIN }
 *               maxAccesses: { type: integer, description: Max times the link can be accessed }
 *     responses:
 *       201:
 *         description: Share link created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 url: { type: string }
 *                 token: { type: string }
 *                 expiresAt: { type: string, format: date-time }
 */

/**
 * @openapi
 * /share-links/{linkId}:
 *   delete:
 *     summary: Revoke a share link immediately
 *     tags: [Share Links]
 *     parameters:
 *       - { name: linkId, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Link revoked }
 *       404: { description: Link not found }
 */

// Authenticated management router — mounted at /share-links
export const shareLinksRouter = Router();
shareLinksRouter.use(authenticate);
shareLinksRouter.get("/", shareController.listShareLinks);
shareLinksRouter.post("/", shareController.createShareLink);
shareLinksRouter.delete("/:linkId", shareController.revokeShareLink);

/**
 * @openapi
 * /share/{token}:
 *   get:
 *     summary: Access a share link without authentication
 *     tags: [Share Links]
 *     security: []
 *     parameters:
 *       - { name: token, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Decrypted secrets for the shared environment
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 environment:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     name: { type: string }
 *                 secrets:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       key: { type: string }
 *                       value: { type: string }
 *       403: { description: Wrong PIN }
 *       404: { description: Link not found }
 *       410: { description: Link expired or max accesses reached }
 *   post:
 *     summary: Access a PIN-protected share link
 *     tags: [Share Links]
 *     security: []
 *     parameters:
 *       - { name: token, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pin: { type: string }
 *     responses:
 *       200: { description: Secrets returned }
 *       403: { description: Wrong PIN }
 *       410: { description: Expired or exhausted }
 */

// Public access router — mounted at /share
export const sharePublicRouter = Router();
sharePublicRouter.get("/:token", shareLinkRateLimiter, shareController.accessShareLink);
sharePublicRouter.post("/:token", shareLinkRateLimiter, shareController.accessShareLink);

export default shareLinksRouter;
