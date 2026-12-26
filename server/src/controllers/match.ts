import type { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.ts";
import { simulateNextBall } from "../services/generate.ts";
import { bucketMap } from "../utils/constant.ts";
import { calculateLeaderboard, getUserPredictions, submitPrediction } from "../services/prediction.ts";
import { broadcastChat } from "../services/broadcast.ts";
import { askMatchQuestion, moderateChatMessage } from "../services/ai.ts";
import { findMatchById } from "../services/matchLookup.ts";
import type { AskBody, BallsQuery, ChatBody, MatchParams, PredictionBody } from "../schemas/match.ts";

const getMatchParamId = (req: Request, res: Response): string => {
    const validated = (res.locals.params as MatchParams | undefined)?.id;
    if(validated) return validated;
    const raw = req.params.id;
    return Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");
};

export const getMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matches = await prisma.match.findMany({
            orderBy: {
                createdAt: "desc"
            },
            include: {
                innings: {
                    orderBy: {
                        inningsNumber: "asc"
                    },
                    select: {
                        id: true,
                        inningsNumber: true,
                        battingTeam: true,
                        bowlingTeam: true,
                        runs: true,
                        wickets: true,
                        legalBalls: true,
                        status: true
                    }
                }
            }
        });
        return res.status(200).json({ matches });
    }
    catch(err){ 
        next(err);
    }
};

export const getBalls = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const { since } = (res.locals.query as BallsQuery | undefined) ?? { since: 0 };
        const balls = await prisma.ball.findMany({
            where: {
                matchId: match.id,
                seq: { gt: since }
            },
            orderBy: {
                seq: "asc"
            },
            include: {
                innings: {
                    select: {
                        inningsNumber: true
                    }
                },
                commentary: {
                    select: {
                        content: true,
                        status: true
                    }
                }
            }
        });
        return res.status(200).json({ balls, lastSeq: match.lastSeq });
    } 
    catch(err){
        next(err);
    }
};

export const getPredictions = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const userId = req.user?.id;
        if(!userId){
            return res.status(401).json({ message: "Authentication required" });
        }
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const predictions = await getUserPredictions(userId, match.id);
        return res.status(200).json({ predictions });
    } 
    catch(err){
        next(err);
    }
};

export const postPredictions = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const userId = req.user?.id;
        if(!userId){
            return res.status(401).json({ message: "Authentication required" });
        }
        const { innings, over, bucket } = req.body as PredictionBody;
        const predictionBucket = bucketMap[bucket];
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const prediction = await submitPrediction(userId, match.id, innings, over, predictionBucket);
        return res.status(201).json({
            message: "Prediction submitted",
            prediction: {
                ...prediction,
                status: "pending",
                actualRuns: null
            }
        });
    } 
    catch(err){
        next(err);
    }
};

export const getLeaderboard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const leaderboard = await calculateLeaderboard(match.id);
        return res.status(200).json({ leaderboard, updatedAt: new Date().toISOString() });
    } 
    catch(err){
        next(err);
    }
};

export const postChat = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const userId = req.user?.id;
        if(!userId){
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { text } = req.body as ChatBody;
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        await moderateChatMessage(text);
        const message = await prisma.chat.create({
            data: {
                text,
                userId,
                matchId: match.id
            },
            select: {
                id: true,
                matchId: true,
                text: true,
                createdAt: true,
                user: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            }
        });
        broadcastChat(match.id, message);
        return res.status(201).json({ message });
    } 
    catch(err){
        next(err);
    }
};

export const postQues = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const { question } = req.body as AskBody;
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const result = await askMatchQuestion(match.id, question);
        return res.status(200).json(result);
    } 
    catch(err){
        next(err);
    }
};

export const simulateBall = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        if(req.user?.role !== "ADMIN"){
            return res.status(403).json({ message: "Forbidden" });
        }
        const ball = await simulateNextBall(match.id);
        return res.status(201).json({ message: "Ball simulated successfully", ball });
    } 
    catch(err){
        next(err);
    }
};

export const getChat = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = getMatchParamId(req, res);
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const recent = await prisma.chat.findMany({
            where: { matchId: match.id },
            orderBy: { createdAt: "desc" },
            take: 50,
            select: {
                id: true,
                matchId: true,
                text: true,
                createdAt: true,
                user: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            }
        });
        return res.status(200).json({ messages: recent.reverse() });
    } 
    catch(err){
        next(err);
    }
};
