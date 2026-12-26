import { Router } from "express";
import { login, me, signup } from "../controllers/auth.ts";
import { authorizationMiddleware } from "../middlewares/auth.ts";
import { validateBody } from "../middlewares/validate.ts";
import { loginSchema, signupSchema } from "../schemas/auth.ts";

const authRouter = Router();

authRouter.post("/signup", validateBody(signupSchema), signup);
authRouter.post("/login", validateBody(loginSchema), login);
authRouter.get("/me", authorizationMiddleware, me);

export default authRouter;
