import { OVERS_LIMIT, TEAM_CODES, TEAM_COLORS } from '../constant'
import type { BackendBallDto, BackendChatDto, BackendLeaderboardEntryDto, BackendMatchDto, BackendPredictionDto, BallEvent, BallsState, BatterLine, BowlingLine, ChatMessage, InningsSummary, LeaderboardEntry, LeaderboardResponse, Match, MatchStatus, OutcomeKind, Prediction, PredictionBucket, PredictionStatus, Team } from './types'

const round2 = (value: number) => Math.round(value * 100) / 100

const formatOvers = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

const shortTeamName = (name: string) => {
    const known = TEAM_CODES[name.trim().toLowerCase()]
    if(known) return known
    const words = name.trim().split(/\s+/).filter(Boolean)
    if(words.length >= 2){
        return words.slice(0, 3).map((w) => w[0]?.toUpperCase()?? '').join('')
    }
    return name.slice(0, 3).toUpperCase()
}

function buildTeam(name: string, fallbackIdx: number): Team {
    const sum = Array.from(name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    return {
        id: slugify(name),
        name,
        nickname: name,
        shortName: shortTeamName(name),
        colorKey: TEAM_COLORS[(sum + fallbackIdx) % TEAM_COLORS.length],
    }
}

function normalizeMatchStatus(status: string): MatchStatus {
    const upper = status.toUpperCase()
    if(upper === 'LIVE') return 'live'
    if(upper === 'COMPLETED') return 'completed'
    return 'upcoming'
}

function buildMatchStatusAndResult(status: MatchStatus, teams: [Team, Team], innings: InningsSummary[]): { statusText: string; resultText: string | null } {
    const latestInnings = innings[innings.length - 1] ?? null
    const firstInnings = innings[0] ?? null
    let statusText = 'Match yet to begin'
    let resultText: string | null = null

    if(status === 'live' && latestInnings){
        const batting = teams.find((t) => t.id === latestInnings.battingTeamId)
        if(latestInnings.runsNeeded !== null && latestInnings.ballsRemaining !== null){
            statusText = `${batting?.name?? teams[1].name} need ${latestInnings.runsNeeded} from ${latestInnings.ballsRemaining} balls`
        } 
        else {
            statusText = `${batting?.name?? teams[0].name} ${latestInnings.runs}/${latestInnings.wickets} (${latestInnings.oversLabel} ov)`
        }
    }
    else if(status === 'completed'){
        if(firstInnings && innings.length === 2 && latestInnings && latestInnings.target !== null){
            const chasing = teams.find((t) => t.id === latestInnings.battingTeamId)
            const defending = teams.find((t) => t.id === firstInnings.battingTeamId)
            if(latestInnings.runs >= latestInnings.target){
                const wicketsLeft = Math.max(10 - latestInnings.wickets, 0)
                resultText = `${chasing?.name?? 'Chasing side'} won by ${wicketsLeft} wicket${wicketsLeft === 1? '': 's'}`
            } 
            else if(latestInnings.runs === latestInnings.target - 1){
                resultText = 'Match tied'
            } 
            else {
                resultText = `${defending?.name?? 'Defending side'} won by ${latestInnings.target - 1 - latestInnings.runs} runs`
            }
        } 
        else {
            resultText = 'Match completed'
        }
        statusText = resultText
    }
    return { statusText, resultText }
}

export function normalizeMatch(raw: BackendMatchDto): Match {
    const team1 = buildTeam(raw.team1, 0)
    const team2 = buildTeam(raw.team2, 1)
    const teams: [Team, Team] = [team1, team2]
    const status = normalizeMatchStatus(raw.status)

    const rawInnings = [...(raw.innings?? [])].sort((a, b) => a.inningsNumber - b.inningsNumber)
    const firstRaw = rawInnings.find((inn) => inn.inningsNumber === 1)

    const innings: InningsSummary[] = rawInnings.filter((inn) => inn.status !== 'NOT_STARTED').map((inn) => {
        const innStatus = inn.status === 'COMPLETED'? 'completed': 'live'
        const number: 1 | 2 = inn.inningsNumber === 2? 2: 1
        const target = number === 2 && firstRaw? firstRaw.runs + 1: null
        const runsNeeded = target !== null? Math.max(target - inn.runs, 0): null
        const ballsRemaining = target !== null? Math.max(OVERS_LIMIT * 6 - inn.legalBalls, 0): null
        const requiredRunRate = target !== null && innStatus === 'live' && runsNeeded !== null && ballsRemaining !== null && ballsRemaining > 0? round2(runsNeeded / (ballsRemaining / 6)): null

        return {
            id: inn.id,
            number,
            battingTeamId: slugify(inn.battingTeam),
            bowlingTeamId: slugify(inn.bowlingTeam),
            runs: inn.runs,
            wickets: inn.wickets,
            legalBalls: inn.legalBalls,
            oversLabel: formatOvers(inn.legalBalls),
            oversLimit: OVERS_LIMIT,
            runRate: inn.legalBalls > 0? round2(inn.runs / (inn.legalBalls / 6)): 0,
            extrasTotal: 0,
            target,
            runsNeeded,
            ballsRemaining,
            requiredRunRate,
            status: innStatus,
            resultText: null,
            atCrease: [],
            bowler: null,
            lastWicket: null,
        }
    })

    const { statusText, resultText } = buildMatchStatusAndResult(status, teams, innings)
    return {
        id: raw.id,
        slug: raw.slug,
        league: null,
        matchNumber: raw.slug? raw.slug.toUpperCase(): null,
        title: raw.name || `${raw.team1} vs ${raw.team2}`,
        format: 'T20',
        venue: null,
        city: null,
        status,
        startTime: raw.createdAt,
        statusText,
        resultText,
        toss: null,
        teams,
        innings,
        currentInningsNumber: raw.currentInnings === 2? 2: raw.currentInnings === 1 && innings.length > 0? 1: null,
    }
}

const lastName = (name: string) => {
    const parts = name.trim().split(/\s+/)
    return parts[parts.length - 1]?? name
}

function buildFallbackBallText(raw: BackendBallDto): string {
    const bowler = lastName(raw.bowler)
    const batter = lastName(raw.batsman)
    if(raw.isWicket){
        return `WICKET! ${batter} is ${raw.wicketType? raw.wicketType.toLowerCase(): 'out'} (${bowler}).`
    }
    if(raw.extraType === 'WIDE') return `${bowler} to ${batter}, wide (${raw.totalRuns} run).`
    if(raw.extraType === 'NO_BALL') return `${bowler} to ${batter}, no ball (${raw.totalRuns} run).`
    if(raw.batsmanRuns === 6) return `SIX! ${batter} launches ${bowler} over the boundary.`
    if(raw.batsmanRuns === 4) return `FOUR! ${batter} drives ${bowler} to the fence.`
    if(raw.totalRuns === 0) return `${bowler} to ${batter}, no run.`
    return `${bowler} to ${batter}, ${raw.totalRuns} run${raw.totalRuns === 1? '': 's'}.`
}   

export function normalizeBall(raw: BackendBallDto): BallEvent {
    const extra = raw.extraType?.toUpperCase()?? null
    let outcome: OutcomeKind = 'runs'
    let label = String(raw.totalRuns)
    
    if(raw.isWicket){
        outcome = 'wicket'
        label = 'W'
    }
    else if(extra === 'WIDE'){
        outcome = 'wide'
        label = 'wd'
    } 
    else if(extra === 'NO_BALL'){
        outcome = 'noball'
        label = 'nb'
    } 
    else if(extra === 'BYE'){
        outcome = 'bye'
        label = 'b'
    } 
    else if(extra === 'LEG_BYE'){
        outcome = 'legbye'
        label = 'lb'
    } 
    else if(raw.batsmanRuns === 0){
        outcome = 'dot'
        label = '0'
    } 
    else if(raw.batsmanRuns === 4){
        outcome = 'four'
        label = '4'
    } 
    else if(raw.batsmanRuns === 6){
        outcome = 'six'
        label = '6'
    }

    const zeroIndexedOver = Math.max(0, raw.overNumber - 1)
    const delivery = raw.deliveryNumber?? 1
    const overLabel = raw.isLegal? `${zeroIndexedOver}.${delivery}`: `${zeroIndexedOver}.${delivery}${label}`

    const commentaryText = raw.commentary?.content?.trim() || buildFallbackBallText(raw)
    const innNo = raw.innings?.inningsNumber?? raw.inningsNumber?? 1

    return {
        seq: raw.seq,
        matchId: raw.matchId,
        inningsId: raw.inningsId,
        inningsNumber: innNo === 2? 2: 1,
        over: raw.overNumber,
        overLabel,
        label,
        runs: raw.totalRuns,
        batRuns: raw.batsmanRuns,
        extraRuns: raw.extras,
        outcome,
        isLegal: raw.isLegal,
        isWicket: raw.isWicket,
        batter: raw.batsman,
        bowler: raw.bowler,
        text: commentaryText,
        wicketText: raw.wicketType?? undefined,
        scoreAfter: { runs: 0, wickets: 0, overs: '0.0' },
        timestamp: raw.createdAt,
    }
}

/* Computes cumulative scoreAfter on every ball in chronological order per innings. */
export function withScoreAfter(balls: BallEvent[]): BallEvent[] {
    const sorted = [...balls].sort((a, b) => a.seq - b.seq)
    const totals = new Map<string, { runs: number; wickets: number; legalBalls: number }>()

    return sorted.map((ball) => {
        const state = totals.get(ball.inningsId)?? { 
            runs: 0,
            wickets: 0, 
            legalBalls: 0 
        }
        state.runs += ball.runs
        if(ball.isWicket) state.wickets += 1
        if(ball.isLegal) state.legalBalls += 1
        totals.set(ball.inningsId, state)

        const zeroIndexedOver = Math.max(0, ball.over - 1)
        const ballInOver = ball.isLegal? state.legalBalls % 6 === 0? 6: state.legalBalls % 6: (state.legalBalls % 6) + 1
        const baseOver = `${zeroIndexedOver}.${ballInOver}`
        const overLabel = ball.isLegal? baseOver: `${baseOver}${ball.label}`

        return {
            ...ball,
            overLabel,
            scoreAfter: {
                runs: state.runs,
                wickets: state.wickets,
                overs: formatOvers(state.legalBalls),
            }  
        }
    })
}

export function mergeBalls(current: BallsState | undefined, incoming: BallEvent[]): BallsState {
    const bySeq = new Map<number, BallEvent>()
    for(const ball of current?.balls ?? []) bySeq.set(ball.seq, ball)
    for(const ball of incoming) bySeq.set(ball.seq, ball)
    const balls = withScoreAfter(Array.from(bySeq.values()))
    return {
        balls,
        lastSeq: balls.reduce((max, ball) => Math.max(max, ball.seq), 0),
    }
}

/* Enriches innings summaries with live batter/bowler stats and synced totals derived from persisted balls. */
export function enrichMatchWithBalls(match: Match, balls: BallEvent[]): Match {
    if(match.innings.length === 0 || balls.length === 0) return match

    const firstPassInnings = match.innings.map((inn) => {
        const innBalls = balls.filter((b) => b.inningsId === inn.id).sort((a, b) => a.seq - b.seq)
        if(innBalls.length === 0) return inn

        const batters = new Map<string, BatterLine>()
        const bowlers = new Map<string, BowlingLine>()
        let runs = 0
        let wickets = 0
        let legalBalls = 0
        let extrasTotal = 0
        let lastWicket: string | null = null

        for(const b of innBalls){
            runs += b.runs
            if(b.isWicket) wickets += 1
            if(b.isLegal) legalBalls += 1
            extrasTotal += b.extraRuns
            const batter = batters.get(b.batter)?? {
                id: slugify(b.batter),
                name: b.batter,
                runs: 0,
                balls: 0,
                fours: 0,
                sixes: 0,
                strikeRate: 0,
                out: false,
                dismissal: null,
                atCrease: true,
                onStrike: false,
            }
            batter.runs += b.batRuns
            if(b.isLegal) batter.balls += 1
            if(b.batRuns === 4) batter.fours += 1
            if(b.batRuns === 6) batter.sixes += 1
            if(b.isWicket){
                batter.out = true
                batter.atCrease = false
                batter.dismissal = b.wicketText?? 'out'
                lastWicket = `${b.batter} (${batter.dismissal})`
            }
            batter.strikeRate = batter.balls > 0? round2((batter.runs / batter.balls) * 100): 0
            batters.set(b.batter, batter)

            const bowler = bowlers.get(b.bowler)?? {
                id: slugify(b.bowler),
                name: b.bowler,
                overs: '0.0',
                balls: 0,
                runs: 0,
                wickets: 0,
                maidens: 0,
                wides: 0,
                noBalls: 0,
                economy: 0,
                bowling: false,
            }
            if(b.isLegal) bowler.balls += 1
            bowler.runs += b.runs
            if(b.isWicket) bowler.wickets += 1
            if(b.outcome === 'wide') bowler.wides += 1
            if(b.outcome === 'noball') bowler.noBalls += 1
            bowler.overs = formatOvers(bowler.balls)
            bowler.economy = bowler.balls > 0? round2(bowler.runs / (bowler.balls / 6)): 0
            bowlers.set(b.bowler, bowler)
        }   

        const latestBall = innBalls[innBalls.length - 1]
        const activeBatters = Array.from(batters.values()).filter((b) => !b.out).slice(-2).map((b) => ({
            ...b,
            atCrease: true,
            onStrike: b.name === latestBall.batter,
        }))

        const currentBowlerRaw = bowlers.get(latestBall.bowler)?? null
        const currentBowler = currentBowlerRaw? { ...currentBowlerRaw, bowling: inn.status === 'live' }: null

        const syncedRuns = Math.max(inn.runs, runs)
        const syncedWickets = Math.max(inn.wickets, wickets)
        const syncedLegalBalls = Math.max(inn.legalBalls, legalBalls)

        return {
            ...inn,
            runs: syncedRuns,
            wickets: syncedWickets,
            legalBalls: syncedLegalBalls,
            oversLabel: formatOvers(syncedLegalBalls),
            runRate: syncedLegalBalls > 0? round2(syncedRuns / (syncedLegalBalls / 6)): 0,
            extrasTotal,
            atCrease: activeBatters,
            bowler: currentBowler,
            lastWicket,
        }
    })

    const firstInn = firstPassInnings.find((inn) => inn.number === 1)
    const enrichedInnings = firstPassInnings.map((inn) => {
        if(inn.number !== 2 || !firstInn) return inn
        const target = firstInn.runs + 1
        const runsNeeded = Math.max(target - inn.runs, 0)
        const ballsRemaining = Math.max(inn.oversLimit * 6 - inn.legalBalls, 0)
        const requiredRunRate = inn.status === 'live' && ballsRemaining > 0? round2(runsNeeded / (ballsRemaining / 6)): null
        return {
            ...inn,
            target,
            runsNeeded,
            ballsRemaining,
            requiredRunRate,
        }
    })

    const { statusText, resultText } = buildMatchStatusAndResult(match.status, match.teams, enrichedInnings)

    return {
        ...match,
        statusText,
        resultText,
        innings: enrichedInnings,
    }
}

export function normalizeBucket(bucket: string): PredictionBucket {
    if(bucket === 'RUNS_0_5' || bucket === '0-5') return '0-5'
    if(bucket === 'RUNS_6_10' || bucket === '6-10') return '6-10'
    return '11+'
}

export function normalizePrediction(raw: BackendPredictionDto): Prediction {
    const status: PredictionStatus = raw.status?? (raw.points !== null? 'settled': 'pending')
    return {
        id: raw.id,
        matchId: raw.matchId,
        inningsId: raw.inningsId,
        inningsNumber: raw.inningsNumber === 2? 2: 1,
        overNumber: raw.overNumber,
        bucket: normalizeBucket(raw.bucket),
        status,
        points: raw.points,
        actualRuns: raw.actualRuns?? null,
        createdAt: raw.createdAt,
        settledAt: raw.scoredAt,
    }
}

export function normalizeChatMessage(raw: BackendChatDto, fallbackMatchId: string): ChatMessage {
    return {
        id: raw.id,
        matchId: raw.matchId?? fallbackMatchId,
        authorId: raw.user?.id?? null,
        author: raw.user?.name?? 'Fan',
        body: raw.text,
        createdAt: raw.createdAt,
    }
}

export function normalizeLeaderboard(payload: unknown, currentUserId?: string): LeaderboardResponse {
    const obj = (payload && typeof payload === 'object'? payload: {}) as {
        leaderboard?: BackendLeaderboardEntryDto[]
        entries?: BackendLeaderboardEntryDto[]
        updatedAt?: string
    }

    const rawList = Array.isArray(payload)? (payload as BackendLeaderboardEntryDto[]): Array.isArray(obj.leaderboard)? obj.leaderboard: Array.isArray(obj.entries)? obj.entries: []

    const entries: LeaderboardEntry[] = rawList.map((entry) => ({
        rank: entry.rank,
        userId: entry.userId,
        name: entry.name?? 'Fan',
        points: entry.points?? 0,
        correct: entry.correct?? 0,
        isCurrentUser: Boolean(currentUserId && entry.userId === currentUserId),
    })).sort((a, b) => a.rank - b.rank)

    return {
        entries,
        updatedAt: obj.updatedAt?? new Date().toISOString(),
    }
}
