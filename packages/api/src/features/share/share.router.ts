import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { shareLinkRateLimiter } from "../../middleware/rateLimiter.js";
import * as shareController from "./share.controller.js";

// Authenticated management router — mounted at /share-links
export const shareLinksRouter = Router();
shareLinksRouter.use(authenticate);
shareLinksRouter.get("/", shareController.listShareLinks);
shareLinksRouter.post("/", shareController.createShareLink);
shareLinksRouter.delete("/:linkId", shareController.revokeShareLink);

// Public access router — mounted at /share
export const sharePublicRouter = Router();
sharePublicRouter.get("/:token", shareLinkRateLimiter, shareController.accessShareLink);
sharePublicRouter.post("/:token", shareLinkRateLimiter, shareController.accessShareLink);

export default shareLinksRouter;
