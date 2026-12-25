import { Router } from "express";
import { getBalls, getChat, getLeaderboard, getMatches, getPredictions, postChat, postPredictions, postQues, simulateBall } from "../controllers/match.ts";
import { authorizationMiddleware } from "../middlewares/auth.ts";

const matchRouter = Router();

matchRouter.get("/", getMatches);
matchRouter.get("/:id/balls", getBalls);
matchRouter.get("/:id/predictions", authorizationMiddleware, getPredictions);
matchRouter.post("/:id/predictions", authorizationMiddleware, postPredictions);
matchRouter.get("/:id/leaderboard", getLeaderboard);
matchRouter.get("/:id/chat", getChat);
matchRouter.post("/:id/chat", authorizationMiddleware, postChat);
matchRouter.post("/:id/ask", postQues);
matchRouter.post("/:id/simulate", authorizationMiddleware, simulateBall);

export default matchRouter;