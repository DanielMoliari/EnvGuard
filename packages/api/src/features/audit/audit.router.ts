import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { requireTeamMember } from "../../middleware/rbac.js";
import * as auditController from "./audit.controller.js";

const router = Router({ mergeParams: true });
router.use(authenticate);

/**
 * @openapi
 * /teams/{teamId}/audit-log:
 *   get:
 *     summary: Get team audit log with optional filters
 *     tags: [Audit]
 *     parameters:
 *       - { name: teamId, in: path, required: true, schema: { type: string } }
 *       - { name: userId, in: query, schema: { type: string } }
 *       - name: action
 *         in: query
 *         schema:
 *           type: string
 *           enum:
 *             - SECRET_CREATED
 *             - SECRET_UPDATED
 *             - SECRET_DELETED
 *             - SECRET_ACCESSED
 *             - ENVIRONMENT_CREATED
 *             - ENVIRONMENT_DELETED
 *             - PROJECT_CREATED
 *             - PROJECT_DELETED
 *             - MEMBER_INVITED
 *             - MEMBER_REMOVED
 *             - MEMBER_ROLE_CHANGED
 *             - TOKEN_CREATED
 *             - TOKEN_REVOKED
 *             - SHARE_LINK_CREATED
 *             - SHARE_LINK_ACCESSED
 *             - USER_LOGIN
 *             - USER_LOGOUT
 *       - { name: from, in: query, schema: { type: string, format: date-time } }
 *       - { name: to, in: query, schema: { type: string, format: date-time } }
 *       - { name: page, in: query, schema: { type: integer, default: 1 } }
 *       - { name: limit, in: query, schema: { type: integer, default: 50, maximum: 100 } }
 *     responses:
 *       200:
 *         description: Paginated audit log
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 entries:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/AuditEntry' }
 *                 total: { type: integer }
 *                 page: { type: integer }
 *                 totalPages: { type: integer }
 */
router.get("/", requireTeamMember(), auditController.getAuditLog);

export default router;
