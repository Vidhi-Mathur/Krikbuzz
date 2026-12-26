import "dotenv/config"
import express, { type Express, type Request, type Response, type NextFunction } from "express";
export const app: Express = express()
import apiRoutes from "./routes/route.ts"
import prisma from "./config/prisma.ts";
import { ballSimulator } from "./services/simulator.ts";
import { attachWebsocket } from "./services/broadcast.ts";
import cors from "cors"

app.use(cors({
    origin: process.env.CLIENT_URL ?? "http://localhost:3000",
    credentials: true,
}));

app.use(express.json({limit: '50mb'}))

app.use(express.urlencoded({extended: true, limit: '50mb'}))

app.use('/api', apiRoutes)

app.use((err: Error & { statusCode?: number; code?: string }, req: Request, res: Response, next: NextFunction) => {
    const code = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(code).json({
        message,
        ...(err.code ? { code: err.code } : {}),
    });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, async () => {
    try {
        const demoMatch = await prisma.match.findUnique({
            where: { slug: "demo" },
            select: { id: true, status: true }
        });
        if(demoMatch?.status === "LIVE"){
            ballSimulator(demoMatch.id);
            console.log("Demo match simulator started");
        }
    } 
    catch(err){
        console.error("Failed to start demo simulator:", err);
    }
});

attachWebsocket(server);