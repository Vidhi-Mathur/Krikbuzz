import { Prisma, type Innings, type PredictionBucket } from "../../generated/prisma/client.ts";
import prisma from "../config/prisma.ts";
import { bucketMap, OVERS_PER_INNINGS } from "../utils/constant.ts";

export const submitPrediction = async (userId: string, matchId: string, innings: number, over: number,bucket: PredictionBucket) => {
    try {
        return await prisma.$transaction(async (tx) => {
            const match = await tx.match.findUnique({
                where: { id: matchId },
                select: { id: true, status: true }
            });
            if(!match){
                throw new Error("Match not found");
            }
            if(match.status !== "LIVE"){
                throw new Error("Predictions are closed for this match");
            }

            //Lock innings row
            const rows = await tx.$queryRaw<Innings[]>`
                SELECT id, "legalBalls", status FROM "Innings"
                WHERE "matchId" = ${matchId} AND "inningsNumber" = ${innings}
                FOR UPDATE
            `;

            const activeInnings = rows[0];
            if(!activeInnings){
                throw new Error("Innings not found");
            }
            if(activeInnings.status !== "IN_PROGRESS"){
                throw new Error("This innings is not in progress");
            }
            if(over > OVERS_PER_INNINGS){
                throw new Error("Over exceeds match overs limit");
            }

            const legalBalls = activeInnings.legalBalls;
            const currentOverFromLegal = Math.floor(legalBalls / 6) + 1;
            const currentOverStarted = await tx.ball.findFirst({
                where: {
                    inningsId: activeInnings.id,
                    overNumber: currentOverFromLegal
                },
                select: { id: true }
            });
            const openOver =
                legalBalls % 6 === 0 && !currentOverStarted
                    ? currentOverFromLegal
                    : currentOverFromLegal + 1;

            if(over !== openOver){
                throw new Error(`Over ${over} is not open for predictions. Open window is over ${openOver}.`);
            }

            //Also verify whether over has already started via any ball
            const existingBallInOpenOver = await tx.ball.findFirst({
                where: {
                    inningsId: activeInnings.id,
                    overNumber: over
                },
                select: { id: true }
            });

            if(existingBallInOpenOver){
                throw new Error(`Predictions are locked for over ${over}`);
            }

            return await tx.prediction.create({
                data: {
                    userId,
                    matchId,
                    bucket,
                    inningsId: activeInnings.id,
                    inningsNumber: innings,
                    overNumber: over
                }
            });
        });
    } 
    catch(err){
        throw err;
    }
};

export const getUserPredictions = async (userId: string, matchId: string) => {
    const predictions = await prisma.prediction.findMany({
        where: { userId, matchId },
        orderBy: { createdAt: "desc" }
    });

    if(predictions.length === 0) return [];

    // Compute actual runs for any over that already has balls
    const balls = await prisma.ball.findMany({
        where: { matchId },
        select: {
            inningsId: true,
            overNumber: true,
            totalRuns: true
        }
    });

    const overRunsMap = new Map<string, number>();
    const startedOvers = new Set<string>();
    for(const ball of balls){
        const key = `${ball.inningsId}:${ball.overNumber}`;
        startedOvers.add(key);
        overRunsMap.set(key, (overRunsMap.get(key) ?? 0) + ball.totalRuns);
    }

    return predictions.map((pred) => {
        const key = `${pred.inningsId}:${pred.overNumber}`;
        const settled = pred.points !== null;
        const locked = !settled && startedOvers.has(key);
        return {
            ...pred,
            status: settled ? "settled" : locked ? "locked" : "pending",
            actualRuns: settled ? (overRunsMap.get(key) ?? 0) : null
        };
    });
};

export const calculateLeaderboard = async (matchId: string) => {
    const leaderboard = await prisma.prediction.groupBy({
        by: ["userId"],
        where: {
            matchId,
            points: { not: null }
        },
        _sum: {
            points: true
        },
        orderBy: {
            _sum: {
                points: "desc"
            }
        }
    });

    if(leaderboard.length === 0) return [];

    const userIds = leaderboard.map((entry) => entry.userId);

    const [users, correctRows] = await Promise.all([
        prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true }
        }),
        prisma.prediction.groupBy({
            by: ["userId"],
            where: {
                matchId,
                userId: { in: userIds },
                points: { gt: 0 }
            },
            _count: {
                _all: true
            }
        })
    ]);

    const userMap = new Map(users.map((user) => [user.id, user.name]));
    const correctMap = new Map(correctRows.map((row) => [row.userId, row._count._all]));

    return leaderboard.map((entry, index) => ({
        rank: index + 1,
        userId: entry.userId,
        name: userMap.get(entry.userId) ?? "Fan",
        points: entry._sum?.points ?? 0,
        correct: correctMap.get(entry.userId) ?? 0
    }));
};

const getActualBucket = (runs: number): PredictionBucket => {
    if(runs <= 5) return "RUNS_0_5";
    if(runs <= 10) return "RUNS_6_10";
    return "RUNS_11_PLUS";
};

export const scorePredictions = async(matchId: string, inningsId: string, inningsNumber: number, overNumber: number) => {
    return prisma.$transaction(async (tx) => {
        const deliveries = await tx.ball.findMany({
            where: {
                matchId,
                inningsId,
                overNumber
            },
            select: {
                totalRuns: true,
                isLegal: true
            }
        });
        if(deliveries.length === 0){
            throw new Error("No deliveries found for this over");
        }

        const legalDeliveries = deliveries.filter((d) => d.isLegal).length;
        if(legalDeliveries < 6){
            throw new Error("Over is not completed yet");
        }

        const totalRuns = deliveries.reduce((sum, ball) => sum + ball.totalRuns, 0);

        const predictions = await tx.prediction.findMany({
            where: {
                matchId,
                inningsId,
                inningsNumber,
                overNumber,
                points: null
            },
            select: {
                id: true,
                bucket: true
            }
        });

        const bucketOrder = Object.values(bucketMap);
        const actualBucket = getActualBucket(totalRuns);
        const actualIndex = bucketOrder.indexOf(actualBucket);

        for(const prediction of predictions){
            const predictedIndex = bucketOrder.indexOf(prediction.bucket);
            const difference = Math.abs(actualIndex - predictedIndex);
            const points = difference === 0 ? 10 : difference === 1 ? 3 : 0;

            await tx.prediction.updateMany({
                where: {
                    id: prediction.id,
                    points: null
                },
                data: {
                    points,
                    scoredAt: new Date()
                }
            });
        }
        return { matchId, inningsNumber, overNumber, totalRuns, actualBucket, predictionsScored: predictions.length }
    });
};
