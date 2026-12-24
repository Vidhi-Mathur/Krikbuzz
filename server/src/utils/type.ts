import type { WebSocket } from "ws";

export type ExtraType = "WIDE" | "NO_BALL" | null;

export type DeliveryOutcome = {
    batsmanRuns: number;
    extras: number;
    totalRuns: number;
    isLegal: boolean;
    isWicket: boolean;
    extraType: ExtraType;
    wicketType: string | null;
};

export type BallEvent = {
    id: string;
    matchId: string;
    inningsId: string;
    inningsNumber?: number;
    seq: number;
    overNumber: number;
    deliveryNumber: number;
    batsman: string;
    bowler: string;
    batsmanRuns: number;
    extras: number;
    totalRuns: number;
    extraType: string | null;
    isLegal: boolean;
    isWicket: boolean;
    wicketType: string | null;
    createdAt: Date;
    innings?: {
        inningsNumber: number;
    };
    commentary?: {
        content: string | null;
        status: string;
    } | null;
};

export type Client = {
    socket: WebSocket;
    matchId: string;
    lastSeq: number;
    replaying: boolean;
    buffer: BallEvent[];
};

export type ChatEvent = {
    id: string;
    text: string;
    createdAt: Date;
    user: {
        id: string;
        name: string;
    };
};

export type BatterAgg = { 
    name: string; 
    inningsNumber: number; 
    runs: number; 
    balls: number; 
    fours: number; 
    sixes: number;
    out: boolean 
};
export type BowlerAgg = { 
    name: string; 
    inningsNumber: number; 
    legalBalls: number; 
    runs: number; 
    wickets: number; 
    wides: number; 
    noBalls: number 
};

export interface AskMatchResult {
    answer: string;
    available: boolean;
    disclaimer: string | null;
    answeredAt: string;
}