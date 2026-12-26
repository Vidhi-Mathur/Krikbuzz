import { Router } from "express";
import { getBalls, getChat, getLeaderboard, getMatches, getPredictions, postChat, postPredictions, postQues, simulateBall } from "../controllers/match.ts";
import { authorizationMiddleware } from "../middlewares/auth.ts";
import { aiRateLimitMiddleware, chatRateLimitMiddleware } from "../middlewares/ratelimit.ts";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.ts";
import { askSchema, ballsQuerySchema, chatSchema, matchParamsSchema, predictionSchema } from "../schemas/match.ts";

const matchRouter = Router();

matchRouter.get("/", getMatches);
matchRouter.get("/:id/balls", validateParams(matchParamsSchema), validateQuery(ballsQuerySchema), getBalls);
matchRouter.get("/:id/predictions", validateParams(matchParamsSchema), authorizationMiddleware, getPredictions);
matchRouter.post( "/:id/predictions", validateParams(matchParamsSchema), authorizationMiddleware, validateBody(predictionSchema), postPredictions);
matchRouter.get("/:id/leaderboard", validateParams(matchParamsSchema), getLeaderboard);
matchRouter.get("/:id/chat", validateParams(matchParamsSchema), getChat);
matchRouter.post("/:id/chat", validateParams(matchParamsSchema), authorizationMiddleware, chatRateLimitMiddleware, validateBody(chatSchema), postChat);
matchRouter.post("/:id/ask", validateParams(matchParamsSchema), aiRateLimitMiddleware, validateBody(askSchema), postQues);
matchRouter.post("/:id/simulate", validateParams(matchParamsSchema), authorizationMiddleware, simulateBall);

export default matchRouter;