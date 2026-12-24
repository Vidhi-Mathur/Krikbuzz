import prisma from "../config/prisma.ts";
import { simulateNextBall } from "./generate.ts";

const runningMatches = new Set<string>();
const INTERVAL = 2500;

export const ballSimulator = (matchId: string) => {
    //Already has a simulator running for this match
    if(runningMatches.has(matchId)) return;
    runningMatches.add(matchId)
    const run = async() => {
        //something stopped it
        if(!runningMatches.has(matchId)) return;
        try {
            const match = await prisma.match.findUnique({
                where: {
                    id: matchId
                },
                select: {
                    status: true 
                }
            })
            if(!match || match.status !== "LIVE"){
                stopMatchSimulator(matchId);
                return;
            }
            await simulateNextBall(matchId);
        }
        catch(err){
            throw err
        }
        //Every 2.5 sec
        if(runningMatches.has(matchId)){
            setTimeout(run, INTERVAL);
        }
    }
    run()
}

export const stopMatchSimulator = (matchId: string) => {
    runningMatches.delete(matchId);
};