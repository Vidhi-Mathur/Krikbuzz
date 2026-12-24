import prisma from "../config/prisma.ts";
import { BLOCKED_TERMS, bowlerCreditedDismissals, LINK_PATTERN, OVERS_PER_INNINGS, RATE_LIMIT_MAX_MESSAGES, RATE_LIMIT_WINDOW_MS } from "../utils/constant.ts";
import type { AskMatchResult, BatterAgg, BowlerAgg } from "../utils/type.ts";
import { broadcastCommentary } from "./broadcast.ts";

export const chatTimestamps = new Map<string, number[]>();

const lastName = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/);
    return parts[parts.length - 1] ?? fullName;
};

const formatOvers = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

const round2 = (value: number) => Math.round(value * 100) / 100;

const callLlmText = async(systemPrompt: string, userPrompt: string, timeoutMs = 4500): Promise<string | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(`${process.env.GEMINI_API_KEY}`)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: systemPrompt }] },
                    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                    generationConfig: { temperature: 0.2, maxOutputTokens: 200 }
                })
            }
        );
        if(!response.ok){
            throw new Error("Failed to call LLM")
        }
        const json = (await response.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        return text || null;
    } 
    catch {
        return null;
    } 
    finally {
        clearTimeout(timer);
    }
}

export const buildDeterministicBallCommentary = (ball: {
    batsman: string;
    bowler: string;
    batsmanRuns: number;
    extras: number;
    totalRuns: number;
    extraType: string | null;
    isWicket: boolean;
    wicketType: string | null;
}) => {
    const bowlerShort = lastName(ball.bowler);
    const batterShort = lastName(ball.batsman);

    if(ball.isWicket){
        const how = ball.wicketType ? ball.wicketType.toLowerCase() : "out";
        return `WICKET! ${bowlerShort} strikes — ${batterShort} is ${how}!`;
    }
    if(ball.extraType === "WIDE"){
        return `${bowlerShort} strays down the leg side, called wide (${ball.totalRuns} run).`;
    }
    if(ball.extraType === "NO_BALL"){
        return `No ball from ${bowlerShort}! Overstepped, ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"} added.`;
    }
    if(ball.batsmanRuns === 6){
        return `SIX! ${batterShort} launches ${bowlerShort} high over the ropes!`;
    }
    if(ball.batsmanRuns === 4){
        return `FOUR! ${batterShort} times ${bowlerShort} cleanly into the gap.`;
    }
    if(ball.totalRuns === 0){
        return `${bowlerShort} to ${batterShort}, dot ball — solidly defended.`;
    }
    return `${bowlerShort} to ${batterShort}, ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"} taken.`;
};

export const generateBallCommentary = async({
    ball,
    scoreRuns,
    scoreWickets,
    scoreOvers,
    matchId,
}: {
    ball: {
        id: string;
        seq: number;
        overNumber: number;
        deliveryNumber: number;
        batsman: string;
        bowler: string;
        batsmanRuns: number;
        extras: number;
        totalRuns: number;
        extraType: string | null;
        isWicket: boolean;
        wicketType: string | null;
    };
    matchId: string;
    scoreRuns: number;
    scoreWickets: number;
    scoreOvers: string;
}) => {
    const commentaryInput = {
        id: ball.id,
        matchId,
        seq: ball.seq,
        overNumber: ball.overNumber,
        deliveryNumber: ball.deliveryNumber,
        batsman: ball.batsman,
        bowler: ball.bowler,
        batsmanRuns: ball.batsmanRuns,
        extras: ball.extras,
        totalRuns: ball.totalRuns,
        extraType: ball.extraType,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        scoreRuns,
        scoreWickets,
        scoreOvers,
    };
    const fallback = buildDeterministicBallCommentary(ball);
    const systemPrompt =
        "You are a cricket ball-by-ball commentator. Write exactly ONE concise, vivid commentary sentence using ONLY the provided ball JSON. Never invent player stats, match venues, or external facts.";
    const userPrompt = JSON.stringify({
        over: ball.overNumber,
        delivery: ball.deliveryNumber,
        batsman: ball.batsman,
        bowler: ball.bowler,
        batsmanRuns: ball.batsmanRuns,
        extras: ball.extras,
        totalRuns: ball.totalRuns,
        extraType: ball.extraType,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        teamScore: `${commentaryInput.scoreRuns}/${commentaryInput.scoreWickets} (${commentaryInput.scoreOvers})`
    });

    const llmLine = await callLlmText(systemPrompt, userPrompt, 3500);
    const content = llmLine ? llmLine.replace(/\s+/g, " ").slice(0, 220) : fallback;

    await prisma.ballCommentary.upsert({
        where: { ballId: ball.id },
        create: {
            ballId: ball.id,
            content,
            status: "GENERATED"
        },
        update: {
            content,
            status: "GENERATED"
        }
    });

    broadcastCommentary(matchId, {
        ballId: ball.id,
        seq: ball.seq,
        content
    });
};

export const checkChatRateLimit = (userId: string, matchId: string) => {
    const key = `${userId}:${matchId}`;
    const now = Date.now();
    const recent = (chatTimestamps.get(key) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

    if(recent.length >= RATE_LIMIT_MAX_MESSAGES){
        const oldest = recent[0] ?? now;
        const retryAfterMs = Math.max(1000, RATE_LIMIT_WINDOW_MS - (now - oldest));
        chatTimestamps.set(key, recent);
        throw new Error(`Slow down — you can send up to 5 messages every 10 seconds. Try again in ${Math.ceil(retryAfterMs / 1000)}s.`)
    }

    recent.push(now);
    chatTimestamps.set(key, recent);
};

export const moderateChatMessage = async (text: string) => {
    if(LINK_PATTERN.test(text)){
        throw new Error("Links are not allowed in fan chat. Keep it about the cricket.");
    }

    const lowered = text.toLowerCase();
    for(const term of BLOCKED_TERMS){
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if(new RegExp(`\\b${escaped}\\b`, "i").test(lowered)){
            throw new Error("That message was blocked by moderation. Keep the chat respectful.");
        }
    }

    const llmVerdict = await callLlmText(
        "Classify whether the user fan chat message contains abuse, hate speech, harassment, slurs, or spam. Reply with exactly ALLOW or BLOCK.",
        text,
        2500
    );

    if(llmVerdict && llmVerdict.toUpperCase().startsWith("BLOCK")){
        throw new Error("That message was blocked by moderation. Keep the chat respectful.");
    }
};

const hasAny = (q: string, terms: string[]) =>
    terms.some((term) => {
        if(term.includes(" ")) return q.includes(term);
        return new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(q);
    });

export const askMatchQuestion = async(matchId: string, rawQuestion: string): Promise<AskMatchResult> => {
    const answeredAt = new Date().toISOString();
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
            innings: {
                orderBy: { inningsNumber: "asc" }
            }
        }
    });

    if(!match){
        throw new Error("Match not found");
    }

    const balls = await prisma.ball.findMany({
        where: { matchId: match.id },
        orderBy: { seq: "asc" }
    });

    const inningsNumberById = new Map(match.innings.map((inn) => [inn.id, inn.inningsNumber]));
    const batters = new Map<string, BatterAgg>();
    const bowlers = new Map<string, BowlerAgg>();
    const extrasByInnings = new Map<number, { total: number; wides: number; noBalls: number; byes: number; legByes: number }>();

    for(const ball of balls){
        const innNo = inningsNumberById.get(ball.inningsId) ?? 1;
        const bKey = `${innNo}:${ball.batsman}`;
        const batter = batters.get(bKey) ?? {
            name: ball.batsman,
            inningsNumber: innNo,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            out: false
        };
        batter.runs += ball.batsmanRuns;
        if(ball.extraType !== "WIDE") batter.balls += 1;
        if(ball.batsmanRuns === 4) batter.fours += 1;
        if(ball.batsmanRuns === 6) batter.sixes += 1;
        if(ball.isWicket) batter.out = true;
        batters.set(bKey, batter);

        const bwKey = `${innNo}:${ball.bowler}`;
        const bowler = bowlers.get(bwKey) ?? {
            name: ball.bowler,
            inningsNumber: innNo,
            legalBalls: 0,
            runs: 0,
            wickets: 0,
            wides: 0,
            noBalls: 0
        };
        if(ball.isLegal) bowler.legalBalls += 1;
        if(ball.extraType === "BYE" || ball.extraType === "LEG_BYE") bowler.runs += ball.batsmanRuns;
        else bowler.runs += ball.totalRuns;
        if(ball.isWicket && ball.wicketType && bowlerCreditedDismissals.includes(ball.wicketType)) bowler.wickets += 1;
        if(ball.extraType === "WIDE") bowler.wides += 1;
        if(ball.extraType === "NO_BALL") bowler.noBalls += 1;
        bowlers.set(bwKey, bowler);

        const ext = extrasByInnings.get(innNo) ?? { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
        ext.total += ball.extras;
        if(ball.extraType === "WIDE") ext.wides += ball.extras;
        if(ball.extraType === "NO_BALL") ext.noBalls += ball.extras;
        if(ball.extraType === "BYE") ext.byes += ball.extras;
        if(ball.extraType === "LEG_BYE") ext.legByes += ball.extras;
        extrasByInnings.set(innNo, ext);
    }

    const firstInnings = match.innings.find((inn) => inn.inningsNumber === 1) ?? null;
    const secondInnings = match.innings.find((inn) => inn.inningsNumber === 2) ?? null;
    const activeInnings = match.innings.find((inn) => inn.status === "IN_PROGRESS") ?? null;

    const target = secondInnings && firstInnings ? firstInnings.runs + 1 : null;
    const runsNeeded = secondInnings && target !== null ? Math.max(target - secondInnings.runs, 0) : null;
    const ballsRemaining = secondInnings ? Math.max(OVERS_PER_INNINGS * 6 - secondInnings.legalBalls, 0) : null;
    const currentRunRate = activeInnings && activeInnings.legalBalls > 0? round2(activeInnings.runs / (activeInnings.legalBalls / 6)): 0;
    const requiredRunRate = secondInnings && secondInnings.status === "IN_PROGRESS" && runsNeeded !== null && ballsRemaining !== null && ballsRemaining > 0? round2(runsNeeded / (ballsRemaining / 6)): null;
    const topBatters = Array.from(batters.values()).sort((a, b) => b.runs - a.runs || a.balls - b.balls);
    const topBowlers = Array.from(bowlers.values()).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);

    const lastBall = balls[balls.length - 1] ?? null;
    const currentOverBalls = activeInnings? balls.filter((b) => b.inningsId === activeInnings.id && b.overNumber === (lastBall?.inningsId === activeInnings.id ? lastBall.overNumber : 1)): [];

    const wicketsList = balls.filter((b) => b.isWicket);
    const lastWicket = wicketsList[wicketsList.length - 1] ?? null;

    const groundedContext = {
        match: {
            name: match.name,
            team1: match.team1,
            team2: match.team2,
            status: match.status,
            currentInnings: match.currentInnings,
            oversLimit: OVERS_PER_INNINGS
        },
        innings: match.innings.map((inn) => ({
            inningsNumber: inn.inningsNumber,
            battingTeam: inn.battingTeam,
            bowlingTeam: inn.bowlingTeam,
            status: inn.status,
            runs: inn.runs,
            wickets: inn.wickets,
            overs: formatOvers(inn.legalBalls),
            runRate: inn.legalBalls > 0 ? round2(inn.runs / (inn.legalBalls / 6)) : 0
        })),
        chase: target !== null && secondInnings? { target, runsNeeded, ballsRemaining, requiredRunRate }: null,
        topBatters: topBatters.slice(0, 5),
        topBowlers: topBowlers.slice(0, 5).map((bw) => ({
            ...bw,
            overs: formatOvers(bw.legalBalls),
            economy: bw.legalBalls > 0 ? round2(bw.runs / (bw.legalBalls / 6)) : 0
        })),
        lastBall: lastBall? {
            overNumber: lastBall.overNumber,
            deliveryNumber: lastBall.deliveryNumber,
            batsman: lastBall.batsman,
            bowler: lastBall.bowler,
            totalRuns: lastBall.totalRuns,
            isWicket: lastBall.isWicket,
            wicketType: lastBall.wicketType
        }: null,
        lastWicket: lastWicket? {
            batsman: lastWicket.batsman,
            bowler: lastWicket.bowler,
            wicketType: lastWicket.wicketType,
            overNumber: lastWicket.overNumber
        }: null,
        totalBallsRecorded: balls.length
    };

    const q = rawQuestion.toLowerCase().trim();

    const ok = (answer: string): AskMatchResult => ({
        answer,
        available: true,
        disclaimer: null,
        answeredAt
    });

    const refuse = (answer: string, disclaimer?: string): AskMatchResult => ({
        answer,
        available: false,
        disclaimer: disclaimer ?? "This detail is not stored in the match database, so no figures were guessed.",
        answeredAt
    });

    if(hasAny(q, ["venue", "stadium", "ground", "city", "weather", "pitch", "toss", "umpire", "crowd"])){
        return refuse("I don't have venue, toss, or weather details in the stored match data.", "Only teams, match status, innings totals, and ball-by-ball deliveries are persisted."
        );
    }

    if(match.status === "UPCOMING"){
        if(hasAny(q, ["who", "teams", "playing", "match"])){
            return ok(`${match.team1} vs ${match.team2} is currently UPCOMING and has not started yet.`);
        }
        return refuse(`${match.team1} vs ${match.team2} has not started yet, so there are no innings scores or ball stats available.`
        );
    }

    if(hasAny(q, ["predict", "prediction", "who will win", "who wins", "winner", "who won", "odds", "chance"])){
        if(match.status === "COMPLETED"){
            if(firstInnings && secondInnings && secondInnings.runs >= firstInnings.runs + 1){
                return ok(`${secondInnings.battingTeam} won (${secondInnings.runs}/${secondInnings.wickets} vs ${firstInnings.battingTeam} ${firstInnings.runs}/${firstInnings.wickets}).`
                );
            }
            if(firstInnings && secondInnings && firstInnings.runs > secondInnings.runs){
                return ok(`${firstInnings.battingTeam} won by ${firstInnings.runs - secondInnings.runs} runs.`
                );
            }
            if(firstInnings && secondInnings && firstInnings.runs === secondInnings.runs){
                return ok("The match ended in a tie.");
            }
            return refuse("The match is marked completed, but complete innings scores are not stored to determine a margin.");
        }
        return refuse(
            "I can't predict the outcome from stored match data — the match is still live.",
            "Forecasts are not part of the persisted match facts."
        );
    }

    if(balls.length === 0 && !activeInnings){
        return refuse("No balls or innings statistics have been recorded for this match yet.");
    }

    if(hasAny(q, ["top scorer", "top batter", "highest scorer", "most runs", "best batter", "batting well"])){
        if(topBatters.length === 0){
            return refuse("No deliveries have been bowled yet, so there are no batter scores.");
        }
        const summary = topBatters
            .slice(0, 3)
            .map((b) => `${b.name} ${b.runs}${b.out ? "" : "*"} (${b.balls} balls)`)
            .join(", ");
        return ok(`Top run-scorers from stored deliveries: ${summary}.`);
    }

    if(hasAny(q, ["bowler", "bowling", "wickets", "figures", "spell", "economy"])){
        if(topBowlers.length === 0){
            return refuse("No deliveries have been bowled yet, so there are no bowling figures.");
        }
        const best = topBowlers[0]!;
        const bestText = `${best.name}: ${best.wickets}/${best.runs} in ${formatOvers(best.legalBalls)} overs`;
        const currentText = lastBall
            ? ` Latest delivery was bowled by ${lastBall.bowler}.`
            : "";
        return ok(`Leading bowling figures: ${bestText}.${currentText}`);
    }

    if(hasAny(q, ["score", "scorecard", "equation", "need", "needs", "target", "chase", "runs", "situation"])){
        if(match.innings.length === 0){
            return refuse("No innings data is recorded yet for this match.");
        }
        const parts = match.innings
            .filter((inn) => inn.status !== "NOT_STARTED")
            .map((inn) => `${inn.battingTeam} ${inn.runs}/${inn.wickets} (${formatOvers(inn.legalBalls)} overs)`);
        if(parts.length === 0){
            return refuse("Play has not started yet.");
        }
        const chaseText =
            secondInnings && secondInnings.status === "IN_PROGRESS" && runsNeeded !== null && ballsRemaining !== null
                ? ` ${secondInnings.battingTeam} need ${runsNeeded} runs from ${ballsRemaining} balls (target ${target}).`
                : "";
        return ok(`${parts.join(" · ")}.${chaseText}`);
    }

    if(hasAny(q, ["run rate", "crr", "rrr", "required rate", "rate"])){
        if(!activeInnings || activeInnings.legalBalls === 0){
            return refuse("No legal balls have been bowled yet to calculate a run rate.");
        }
        const crr = `Current run rate is ${currentRunRate.toFixed(2)}.`;
        const rrr =
            requiredRunRate !== null
                ? ` Required run rate is ${requiredRunRate.toFixed(2)} (${runsNeeded} needed off ${ballsRemaining} balls).`
                : "";
        return ok(`${crr}${rrr}`);
    }

    if(hasAny(q, ["last wicket", "who got out", "dismissal"])){
        if(!lastWicket){
            return refuse("No wicket has fallen in the recorded deliveries yet.");
        }
        return ok(
            `Last wicket: ${lastWicket.batsman} (${lastWicket.wicketType ?? "out"}) bowled by ${lastWicket.bowler} in over ${lastWicket.overNumber}.`
        );
    }

    if(hasAny(q, ["this over", "last over", "recent balls", "current over"])){
        if(currentOverBalls.length === 0){
            return refuse("No balls have been bowled in the active over yet.");
        }
        const overRuns = currentOverBalls.reduce((sum, b) => sum + b.totalRuns, 0);
        const overNum = currentOverBalls[0]!.overNumber;
        return ok(
            `Over ${overNum}: ${overRuns} run${overRuns === 1 ? "" : "s"} from ${currentOverBalls.length} recorded deliveries.`
        );
    }

    if(hasAny(q, ["extras", "wide", "wides", "no ball", "no-ball"])){
        if(!activeInnings) return refuse("No innings data recorded yet.");
        const ext = extrasByInnings.get(activeInnings.inningsNumber) ?? {
            total: 0,
            wides: 0,
            noBalls: 0,
            byes: 0,
            legByes: 0
        };
        return ok(
            `Extras in innings ${activeInnings.inningsNumber}: ${ext.total} (${ext.wides} wides, ${ext.noBalls} no-balls, ${ext.byes} byes, ${ext.legByes} leg byes).`
        );
    }

    if(hasAny(q, ["who", "teams", "playing", "status"])){
        return ok(`${match.team1} vs ${match.team2} (${match.status}).`);
    }

    // Try optional LLM strictly grounded in computed database JSON; if unavailable or off-scope, refuse cleanly.
    const llmAnswer = await callLlmText(
        "You are Krikbuzz Match Assistant. Answer ONLY using exact numbers and facts from the provided JSON database snapshot. If the question asks for anything not directly present in the JSON (such as venues, weather, career stats, future predictions, or player details not listed), respond starting with 'UNAVAILABLE:' and explain what is missing. Never invent a number.",
        JSON.stringify({ question: rawQuestion, databaseFacts: groundedContext }),
        4500
    );

    if(llmAnswer){
        if(llmAnswer.toUpperCase().startsWith("UNAVAILABLE:")){
            return refuse(llmAnswer.replace(/^UNAVAILABLE:\s*/i, "").trim());
        }
        return ok(llmAnswer);
    }

    return refuse(
        "I can only answer questions supported by the stored match data — try asking about the score, run rate, top scorer, bowling figures, extras, or the latest over."
    );
};
