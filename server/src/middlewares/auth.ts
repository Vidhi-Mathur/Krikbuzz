import 'dotenv/config'
import type { Request, Response, NextFunction } from "express";
import { type JwtPayload, TokenExpiredError, verify } from "jsonwebtoken";

export const authorizationMiddleware = (req: Request, res: Response, next: NextFunction) => {
    try {
        let authorization = req.headers.authorization
        if(!authorization){
            return res.status(401).json({message: 'Unauthorized'})
        }
        let token = authorization.split(' ')[1]
        if(!token){
            return res.status(401).json({message: 'Unauthorized'})
        }
        let secret = process.env.ACCESS_SECRET_KEY
        if(!secret){    
            throw new Error("ACCESS_SECRET_KEY is not configured");
        }   
        let decodedToken: JwtPayload
        try {
            const decoded = verify(token, secret)
            if(typeof decoded === "string") {
                return res.status(401).json({ message: "Invalid token" });
            }
            decodedToken = decoded
        }
        catch(err){
            if(err instanceof TokenExpiredError){
                return res.status(401).json({message: 'Token expired'})
            }
            return res.status(401).json({message: 'Invalid token'})
        }
        if(typeof decodedToken.sub !== "string" || typeof decodedToken.role !== "string"){
            return res.status(401).json({ message: "Invalid token payload" });
        }
        req.user = {
            id: decodedToken.sub,
            role: decodedToken.role
        };
        next()
    }
    catch(err){
        next(err)
    }
}