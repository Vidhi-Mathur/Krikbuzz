import { Router } from "express";
import { login, signup } from "../controllers/auth.ts";

const authRouter = Router()

//{email,password,name}
authRouter.post('/signup', signup) 
//{email,password} → { "token": "...", "user": {...} }. Bearer token auth.
authRouter.post('/login', login)

export default authRouter