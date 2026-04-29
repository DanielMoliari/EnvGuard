import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import * as tokensController from "./tokens.controller.js";

const router = Router();
router.use(authenticate);

router.get("/", tokensController.listTokens);
router.post("/", tokensController.createToken);
router.delete("/:tokenId", tokensController.revokeToken);

export default router;
