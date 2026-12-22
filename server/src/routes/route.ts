import { Router } from "express";
import { checkHealth } from "../controllers/controller.ts";
import authRouter from "./auth.ts";
import matchRouter from "./match.ts";

const router = Router()

router.get('/health', checkHealth);
router.use('/auth', authRouter)
router.use('/matches', matchRouter)

export default router;

