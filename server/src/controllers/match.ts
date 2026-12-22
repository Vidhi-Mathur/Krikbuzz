import type { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.ts";

export const getMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const matches = await prisma.match.findMany({
            orderBy: {
                createdAt: "desc"
            }
        });
        return res.status(200).json({ matches });
    } 
    catch(err){
        next(err);
    }
};
