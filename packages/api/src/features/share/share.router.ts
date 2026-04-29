import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { shareLinkRateLimiter } from "../../middleware/rateLimiter.js";
import * as shareController from "./share.controller.js";

const router = Router();

// Public — no auth required
router.get("/:token", shareLinkRateLimiter, shareController.accessShareLink);
router.post("/:token", shareLinkRateLimiter, shareController.accessShareLink);

// Authenticated — manage own links
router.post("/", authenticate, shareController.createShareLink);
router.delete("/:linkId", authenticate, shareController.revokeShareLink);

export default router;
