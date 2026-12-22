import { Router } from "express";
import { getMatches } from "../controllers/match.ts";
import { getBalls, getLeaaderboard, postChat, postPredictions, postQues, simulateMatch } from "../controllers/controller.ts";

const matchRouter = Router()

matchRouter.get('/', getMatches)
//{ "balls": [...] } every ball after seq, ?since=<seq> as query
matchRouter.get('/:id/balls', getBalls)
//{innings, over, bucket} with bucket 0-5, 6-10 or 11+.
matchRouter.post('/:id/predictions', postPredictions)
matchRouter.get('/:id/leaderboard', getLeaaderboard) 
//text
matchRouter.post('/:id/chat', postChat) 
//{ques} -> {"answer": ...}
matchRouter.post('/:id/ask', postQues) 
//Admin only
matchRouter.post('/:id/simulate', simulateMatch)

export default matchRouter