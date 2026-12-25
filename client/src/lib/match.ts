import type { BallEvent, InningsSummary, Match, OverSummary, PredictionBucket } from './api/types'

export const PREDICTION_BUCKETS: Array<{ value: PredictionBucket, label: string, hint: string }> = [
  { value: '0-5', label: '0–5', hint: 'Tight over — dots and singles' },
  { value: '6-10', label: '6–10', hint: 'Steady scoring with a boundary' },
  { value: '11+', label: '11+', hint: 'Big over — boundaries and extras' }
]

export function scoreText(innings: InningsSummary | null | undefined): string {
    if(!innings) return '—'
    return innings.wickets >= 10 ? `${innings.runs}` : `${innings.runs}/${innings.wickets}`
}

export function inningsForTeam(match: Match, teamId: string): InningsSummary | null {
    for(let i = match.innings.length - 1; i >= 0; i -= 1) {
      if(match.innings[i].battingTeamId === teamId) return match.innings[i]
    }
    return null
}

export function currentInnings(match: Match | null | undefined): InningsSummary | null {
    if(!match || match.innings.length === 0) return null
    return match.innings[match.innings.length - 1]
}

/** The over currently being bowled (or about to start) for an innings. */
export function lastOverFromBalls( balls: BallEvent[], inningsId: string | undefined | null): OverSummary | null {
    if(!inningsId) return null
    const inningsBalls = balls.filter((ball) => ball.inningsId === inningsId)
    if(inningsBalls.length === 0) return null
    const latest = inningsBalls[inningsBalls.length - 1]
    const overBalls = inningsBalls.filter((ball) => ball.over === latest.over)
    const legalBalls = overBalls.filter((ball) => ball.isLegal).length
    return {
        over: latest.over,
        runs: overBalls.reduce((sum, ball) => sum + ball.runs, 0),
        wickets: overBalls.filter((ball) => ball.isWicket).length,
        legalBalls,
        complete: legalBalls >= 6,
        balls: overBalls,
    }
}

/* The next over that can still be predicted. Mirrors the server rule: once any ball of the current over has been bowled, the window moves to the next one */
export function openPredictionOver(match: Match | null | undefined,): { innings: InningsSummary; overNumber: number } | null {
    if(!match || match.status !== 'live') return null
    const innings = currentInnings(match)
    if(!innings || innings.status !== 'live') return null
    const legalBalls = innings.legalBalls
    const overNumber =
      legalBalls % 6 === 0 ? legalBalls / 6 + 1 : Math.floor(legalBalls / 6) + 2
    if(overNumber > innings.oversLimit) return null
    return { innings, overNumber }
}

export function bucketForRuns(runs: number): PredictionBucket {
    if(runs <= 5) return '0-5'
    if(runs <= 10) return '6-10'
    return '11+'
}

export function bucketLabel(bucket: PredictionBucket): string {
    return PREDICTION_BUCKETS.find((item) => item.value === bucket)?.label ?? bucket
}

export function ballCountLabel(count: number): string {
    return `${count} ball${count === 1 ? '' : 's'}`
}
