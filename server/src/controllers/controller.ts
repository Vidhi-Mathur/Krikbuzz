import type { NextFunction, Request, Response } from "express";
import prisma from "../config/prisma.ts";

export const checkHealth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        return res.status(200).json({ status: "ok" });
    } 
    catch(err) {
        next(err)
    }
};