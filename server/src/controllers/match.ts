import type { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.ts";
import { simulateNextBall } from "../services/generate.ts";
import { bucketMap } from "../utils/constant.ts";
import { calculateLeaderboard, getUserPredictions, submitPrediction } from "../services/prediction.ts";
import { broadcastChat } from "../services/broadcast.ts";
import { askMatchQuestion, checkChatRateLimit, moderateChatMessage } from "../services/ai.ts";
import { findMatchById } from "../services/matchLookup.ts";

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
        const matchId = req.params.id;
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const since = req.query.since === undefined ? 0 : Number(req.query.since);
        if(!Number.isSafeInteger(since) || since < 0){
            return res.status(400).json({ message: "Invalid since sequence parameter" });
        }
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
        const matchId = req.params.id;
        const userId = req.user?.id;
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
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
        const matchId = req.params.id;
        const userId = req.user?.id;
        const { innings, over, bucket } = req.body ?? {};
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
        if(!userId){
            return res.status(401).json({ message: "Authentication required" });
        }
        if(!Number.isInteger(innings) || innings < 1 || !Number.isInteger(over) || over < 1){
            return res.status(400).json({ message: "Invalid innings or over" });
        }
        const predictionBucket = bucketMap[bucket as keyof typeof bucketMap];
        if(!predictionBucket){
            return res.status(400).json({ message: "Invalid bucket. Expected 0-5, 6-10, or 11+" });
        }
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const prediction = await submitPrediction(userId, match.id, innings, over, predictionBucket);
        return res.status(201).json({ message: "Prediction submitted", prediction: {
                ...prediction,
                status: "pending",
                actualRuns: null
        }});
    } 
    catch(err){
        next(err);
    }
};

export const getLeaderboard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = req.params.id;
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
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
        const matchId = req.params.id;
        const userId = req.user?.id;
        const { text } = req.body ?? {};
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
        if(!userId){
            return res.status(401).json({ message: "Unauthorized" });
        }
        if(typeof text !== "string" || !text.trim()){
            return res.status(400).json({ message: "Message cannot be empty" });
        }
        const trimmed = text.trim();
        if(trimmed.length > 500){
            return res.status(400).json({ message: "Message cannot exceed 500 characters" });
        }
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        //TODO: Rate limitation via upstash + check moderation
        //checkChatRateLimit(userId, match.id);
        //await moderateChatMessage(trimmed);
        const message = await prisma.chat.create({
            data: {
                text: trimmed,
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
        const matchId = req.params.id;
        const { question } = req.body ?? {};
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
        if(typeof question !== "string" || !question.trim()){
            return res.status(400).json({ message: "Question is required" });
        }
        const match = await findMatchById(matchId);
        if(!match){
            return res.status(404).json({ message: "Match not found" });
        }
        const result = await askMatchQuestion(match.id, question.trim());
        return res.status(200).json(result);
    } 
    catch(err){
        next(err);
    }
};

export const simulateBall = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matchId = req.params.id;
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
        const match = await findMatchById(matchId);
        if(!match) {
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
        const matchId = req.params.id;
        if(!matchId){
            return res.status(400).json({ message: "Match ID is required" });
        }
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
