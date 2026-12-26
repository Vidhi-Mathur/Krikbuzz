import prisma from "../config/prisma.ts";
import { getTeamRoster, OVERS_PER_INNINGS, outcomes } from "../utils/constant.ts";
import type { DeliveryOutcome } from "../utils/type.ts";
import { generateBallCommentary } from "./ai.ts";
import { broadcastBall, broadcastMatchUpdate, broadcastOverScored } from "./broadcast.ts";
import { fetchMatchWithInnings, findMatchById } from "./matchLookup.ts";
import { scorePredictions } from "./prediction.ts";

const formatOvers = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

const pickCurrentStrikerAndBowler = (battingTeam: string, bowlingTeam: string, overNumber: number, priorBalls: Array<{ batsmanRuns: number; isLegal: boolean; isWicket: boolean; overNumber: number }>) => {
    const battingRoster = getTeamRoster(battingTeam).batters;
    const bowlingRoster = getTeamRoster(bowlingTeam).bowlers;

    let strikerIdx = 0;
    let nonStrikerIdx = 1;
    let nextBatterIdx = 2;
    let prevOver = 1;

    for(const b of priorBalls){
        if(b.overNumber !== prevOver){
            [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
            prevOver = b.overNumber;
        }
        if(b.isWicket){
            strikerIdx = nextBatterIdx < battingRoster.length ? nextBatterIdx : battingRoster.length - 1;
            nextBatterIdx += 1;
        } 
        else if(b.isLegal && b.batsmanRuns % 2 === 1){
            [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
        }
    }

    if(priorBalls.length > 0 && priorBalls[priorBalls.length - 1]!.overNumber !== overNumber){
        [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    }

    const batsman = battingRoster[strikerIdx] ?? battingRoster[0] ?? "Batsman";
    const bowler = bowlingRoster[(overNumber - 1) % bowlingRoster.length] ?? bowlingRoster[0] ?? "Bowler";
    return { batsman, bowler };
}

export const simulateNextBall = async (matchId: string) => {
    const match = await findMatchById(matchId);
    if(!match){
        throw new Error("Match not found")
    }
    if(match.status != "LIVE"){
        throw new Error("Match not live")
    }
    const delivery = generateDelivery();

    const result = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{
            id: string;
            inningsNumber: number;
            battingTeam: string;
            bowlingTeam: string;
            runs: number;
            wickets: number;
            legalBalls: number;
        }[]>`
            SELECT id, "inningsNumber", "battingTeam", "bowlingTeam", runs, wickets, "legalBalls"
            FROM "Innings"
            WHERE "matchId" = ${match.id} AND status = 'IN_PROGRESS'
            FOR UPDATE
        `;
        const innings = rows[0];

        if(!innings){
            throw new Error("No active innings found");
        }

        const legalBalls = innings.legalBalls;
        const overNumber = Math.floor(legalBalls / 6) + 1;
        const deliveryNumber = (legalBalls % 6) + 1;
        const completesOver = delivery.isLegal && (legalBalls + 1) % 6 === 0;

        const priorBalls = await tx.ball.findMany({
            where: { inningsId: innings.id },
            orderBy: { seq: "asc" },
            select: {
                batsmanRuns: true,
                isLegal: true,
                isWicket: true,
                overNumber: true
            }
        });

        const { batsman, bowler } = pickCurrentStrikerAndBowler(
            innings.battingTeam,
            innings.bowlingTeam,
            overNumber,
            priorBalls
        );

        const updatedMatch = await tx.match.update({
            where: { id: match.id },
            data: {
                lastSeq: {
                    increment: 1
                }
            },
            select: {
                lastSeq: true
            }
        });

        const savedBall = await tx.ball.create({
            data: {
                matchId: match.id,
                inningsId: innings.id,
                seq: updatedMatch.lastSeq,
                overNumber,
                deliveryNumber,
                batsman,
                bowler,
                ...delivery
            },
            include: {
                innings: {
                    select: {
                        inningsNumber: true
                    }
                }
            }
        });

        const newRuns = innings.runs + delivery.totalRuns;
        const newWickets = innings.wickets + (delivery.isWicket ? 1 : 0);
        const newLegalBalls = innings.legalBalls + (delivery.isLegal ? 1 : 0);

        await tx.innings.update({
            where: { id: innings.id },
            data: {
                runs: newRuns,
                wickets: newWickets,
                legalBalls: newLegalBalls
            }
        });

        let targetRuns: number | null = null;
        if(innings.inningsNumber === 2){
            const firstInnings = await tx.innings.findUnique({
                where: {
                    matchId_inningsNumber: {
                        matchId: match.id,
                        inningsNumber: 1
                    }
                },
                select: { runs: true }
            });
            if(firstInnings) targetRuns = firstInnings.runs + 1;
        }

        const inningsEnded =
            newLegalBalls >= OVERS_PER_INNINGS * 6 ||
            newWickets >= 10 ||
            (targetRuns !== null && newRuns >= targetRuns);

        let loopedDemo = false;

        if(inningsEnded){
            if(innings.inningsNumber === 1){
                await tx.innings.update({
                    where: { id: innings.id },
                    data: { status: "COMPLETED" }
                });
                await tx.innings.upsert({
                    where: {
                        matchId_inningsNumber: {
                            matchId: match.id,
                            inningsNumber: 2
                        }
                    },
                    create: {
                        matchId: match.id,
                        inningsNumber: 2,
                        battingTeam: innings.bowlingTeam,
                        bowlingTeam: innings.battingTeam,
                        status: "IN_PROGRESS",
                        runs: 0,
                        wickets: 0,
                        legalBalls: 0
                    },
                    update: {
                        status: "IN_PROGRESS",
                        runs: 0,
                        wickets: 0,
                        legalBalls: 0
                    }
                });
                await tx.match.update({
                    where: { id: match.id },
                    data: { currentInnings: 2 }
                });
            } else if(match.slug === "demo"){
                loopedDemo = true;
                await tx.ball.deleteMany({ where: { matchId: match.id } });
                await tx.prediction.deleteMany({ where: { matchId: match.id } });
                await tx.innings.updateMany({
                    where: { matchId: match.id, inningsNumber: 1 },
                    data: { status: "IN_PROGRESS", runs: 0, wickets: 0, legalBalls: 0 }
                });
                await tx.innings.updateMany({
                    where: { matchId: match.id, inningsNumber: 2 },
                    data: { status: "NOT_STARTED", runs: 0, wickets: 0, legalBalls: 0 }
                });
                await tx.match.update({
                    where: { id: match.id },
                    data: { currentInnings: 1 }
                });
            } else {
                await tx.innings.update({
                    where: { id: innings.id },
                    data: { status: "COMPLETED" }
                });
                await tx.match.update({
                    where: { id: match.id },
                    data: { status: "COMPLETED" }
                });
            }
        }

        return {
            ball: savedBall,
            innings,
            overNumber,
            completesOver,
            loopedDemo,
            scoreRuns: newRuns,
            scoreWickets: newWickets,
            scoreOvers: formatOvers(newLegalBalls)
        };
    });

    const updatedMatch = await fetchMatchWithInnings(match.id);

    if(result.loopedDemo && updatedMatch){
        broadcastMatchUpdate(match.id, updatedMatch);
    } else {
        broadcastBall(match.id, result.ball, updatedMatch ?? undefined);
    }

    if(result.completesOver && !result.loopedDemo){
        try {
            const scored = await scorePredictions(
                match.id,
                result.innings.id,
                result.innings.inningsNumber,
                result.overNumber
            );
            broadcastOverScored(match.id, {
                inningsNumber: scored.inningsNumber,
                overNumber: scored.overNumber,
                totalRuns: scored.totalRuns
            });
        }
        catch(err){
            throw err
        }
    }

    if(!result.loopedDemo){
        void generateBallCommentary({
            ...result,
            matchId: match.id
        }).catch((err) => {
            console.error("Commentary generation failed:", err);
        });
    }
    return result.ball;
};

//Generate one delivery using weighted random selection
const generateDelivery = (): DeliveryOutcome => {
    const random = Math.random() * 100;
    let cumulativeWeight = 0;

    for(const item of outcomes){
        cumulativeWeight += item.weight;
        if(random < cumulativeWeight){
            return { ...item.outcome };
        }
    }

    return { ...outcomes[0]!.outcome };
};
