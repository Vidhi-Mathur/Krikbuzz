import { Router } from "express";
import {
    getBalls,
    getChat,
    getLeaderboard,
    getMatches,
    getPredictions,
    postChat,
    postPredictions,
    postQues,
    simulateBall
} from "../controllers/match.ts";
import { authorizationMiddleware } from "../middlewares/auth.ts";

const matchRouter = Router();

matchRouter.get("/", getMatches);
//{ "balls": [...] } every ball after seq, ?since=<seq> as query
matchRouter.get("/:id/balls", getBalls);
//Authenticated user's predictions for this match
matchRouter.get("/:id/predictions", authorizationMiddleware, getPredictions);
//{innings, over, bucket} with bucket 0-5, 6-10 or 11+.
matchRouter.post("/:id/predictions", authorizationMiddleware, postPredictions);
matchRouter.get("/:id/leaderboard", getLeaderboard);
//text
matchRouter.get("/:id/chat", getChat);
matchRouter.post("/:id/chat", authorizationMiddleware, postChat);
//{question} -> {"answer": ...}
matchRouter.post("/:id/ask", postQues);
//Admin only, for manually simulate one ball
matchRouter.post("/:id/simulate", authorizationMiddleware, simulateBall);

export default matchRouter;
