import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import prisma from "../config/prisma.ts";
import type { BallEvent, ChatEvent, Client } from "../utils/type.ts";
import { findMatchById } from "./matchLookup.ts";

const clients = new Set<Client>();

export const attachWebsocket = (server: Server) => {
    const wss = new WebSocketServer({
        server,
        path: '/ws'
    })
    //Accept connection, and identify client watching
    wss.on("connection", async(socket, req) => {
        const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`)
        const matchId = url.searchParams.get("matchId")
        const since = Number(url.searchParams.get("since") ?? 0);
        if(!matchId || !Number.isSafeInteger(since) || since < 0){
            socket.close(1008, "Invalid matchId or since");
            return;
        }
        try {
            const match = await findMatchById(matchId);
            if (!match || socket.readyState !== WebSocket.OPEN) {
                if (socket.readyState === WebSocket.OPEN) {
                    socket.close(1008, "Match not found");
                }
                return;
            }

            const client: Client = {
                socket,
                matchId: match.id,
                lastSeq: since,
                replaying: true,
                buffer: []
            }
            clients.add(client)
            socket.on("close", () => clients.delete(client))
            socket.on("error", () => clients.delete(client))

            //Send missed balls when a client reconnects.
            const missingBalls = await prisma.ball.findMany({
                where: {
                    matchId: match.id,
                    seq: {
                        gt: since
                    }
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
            })
            if(socket.readyState !== WebSocket.OPEN){
                clients.delete(client)
                return;
            }
            //Missed balls first, then newly generated balls.
            for(const ball of missingBalls){
                socket.send(JSON.stringify({
                    type: "ball",
                    seq: ball.seq,
                    ball
                }))
                client.lastSeq = ball.seq
            }
            client.buffer.sort((a, b) => a.seq - b.seq)
            for(const ball of client.buffer){
                if(ball.seq <= client.lastSeq) continue;
                socket.send(JSON.stringify({
                    type: "ball",
                    seq: ball.seq,
                    ball
                }))
                client.lastSeq = ball.seq
            }
            client.buffer = []
            client.replaying = false
        }
        catch(err){
            for(const c of clients) {
                if (c.socket === socket) clients.delete(c);
            }
            if(socket.readyState === WebSocket.OPEN) {
                socket.close(1011, "Internal server error");
            }
            throw err
        }
    })
    return wss;
}

const sendToMatchClients = (matchId: string, payload: unknown) => {
    const serialized = JSON.stringify(payload);
    for (const client of clients) {
        if (client.matchId !== matchId) continue;
        if (client.socket.readyState !== WebSocket.OPEN) {
            clients.delete(client);
            continue;
        }
        client.socket.send(serialized);
    }
};

export const broadcastBall = (matchId: string, ball: BallEvent, match?: unknown) => {
    for(const client of clients){
        if(client.matchId !== matchId) continue
        if(client.socket.readyState !== WebSocket.OPEN){
            clients.delete(client)
            continue;
        }
        if(client.replaying){
            client.buffer.push(ball)
            continue
        }
        if(ball.seq <= client.lastSeq) continue
        client.socket.send(JSON.stringify({
            type: "ball",
            seq: ball.seq,
            ball,
            ...(match ? { match } : {})
        }))
        client.lastSeq = ball.seq
    }
}

export const broadcastChat = (matchId: string, message: ChatEvent) => {
    sendToMatchClients(matchId, {
        type: "chat",
        message
    });
};

export const broadcastCommentary = (matchId: string, payload: { ballId: string; seq: number; content: string }) => {
    sendToMatchClients(matchId, {
        type: "commentary",
        ...payload
    });
};

export const broadcastMatchUpdate = (matchId: string, match: unknown) => {
    sendToMatchClients(matchId, {
        type: "match_update",
        match
    });
};

export const broadcastOverScored = (matchId: string, payload: { inningsNumber: number; overNumber: number; totalRuns: number }) => {
    sendToMatchClients(matchId, {
        type: "over_scored",
        ...payload
    });
};
