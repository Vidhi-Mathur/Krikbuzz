'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { Check, CircleAlert, CircleCheck, Lock, Target, Trophy } from 'lucide-react'
import { api } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { validatePrediction } from '@/lib/validation'
import type { Prediction, PredictionBucket } from '@/lib/api/types'
import { formatPoints } from '@/lib/format'
import { PREDICTION_BUCKETS, bucketForRuns, bucketLabel, currentInnings, openPredictionOver } from '@/lib/match'
import { useAuth } from '@/hooks/use-auth'
import { useMatchRoom } from '@/hooks/use-match-room'
import { Badge } from '@/components/ui/badge'
import { Button, buttonClasses } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { BallChip } from './bits'

function statusCopy(prediction: Prediction): string {
    if(prediction.status === 'settled'){
        const actual = prediction.actualRuns ?? 0
        return `${actual} run${actual === 1 ? '' : 's'} · ${bucketLabel(bucketForRuns(actual))} bucket`
    }
    if(prediction.status === 'locked') return 'Over under way'
    return 'Waiting for the over to start'
}

function PredictionRow({ prediction }: { prediction: Prediction }){
    const won = prediction.status === 'settled' && (prediction.points ?? 0) > 0
    return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <span className="font-display font-numeric flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-surface-raised text-sm font-bold text-foreground">
            O{prediction.overNumber}
        </span>
        <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">
                Called {bucketLabel(prediction.bucket)} runs
            </p>
            <p className="mt-0.5 text-xs text-muted">
                Over {prediction.overNumber} · {statusCopy(prediction)}
            </p>
        </div>
        {prediction.status === 'settled' ? (
            <span className={cn('font-display font-numeric shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tracking-wide uppercase', won ? 'bg-jade/20 text-jade-soft' : 'bg-field text-muted')}>
                {won ? `+${prediction.points}` : '0'} pts
            </span>
            ): (
            <Badge tone="violet">
                {prediction.status === 'locked'? 'In play': 'Pending'}
            </Badge>
        )}
    </li>
    )
}

function ClosedPanel({ title, description, children }: { title: string, description: string, children?: React.ReactNode }){
    return (
    <Card className="flex flex-col items-center px-5 py-9 text-center sm:px-8 sm:py-12">
        <span className="flex size-12 items-center justify-center rounded-xl border border-line bg-surface-raised text-muted">
            <Lock className="size-5" aria-hidden="true" />
        </span>
        <h2 className="font-display mt-4 text-2xl leading-none font-bold tracking-wide text-foreground uppercase">
            {title}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">        
            {description}
        </p>
        {children? 
            <div className="mt-5 flex flex-wrap justify-center gap-2">          
                {children}
            </div>
        :  null}
    </Card>
    )
}

export function PredictionTab(){
    const { match, balls, predictions, registerPrediction } = useMatchRoom()
    const { user, status: authStatus } = useAuth()
    const [selectionState, setSelectionState] = useState<{ key: string; value: PredictionBucket } | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const [feedbackState, setFeedbackState] = useState<{ key: string; tone: 'success' | 'error'; message: string } | null>(null)
    const [rulesOpen, setRulesOpen] = useState(false)
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([])

    const predictionOver = openPredictionOver(match)
    const overKey = predictionOver? `${predictionOver.innings.id}-${predictionOver.overNumber}`: 'none'
    const selected = selectionState?.key === overKey ? selectionState.value : null
    const feedback = feedbackState?.key === overKey ? feedbackState : null
    const setSelected = (value: PredictionBucket | null) =>
        setSelectionState(value ? { key: overKey, value } : null)
    const setFeedback = (value: { tone: 'success' | 'error'; message: string } | null) =>
        setFeedbackState(value ? { key: overKey, ...value } : null)

    if(!match) return null

    const predictHref = `/matches/${match.id}?tab=predict`
    const leaderboardHref = `/matches/${match.id}?tab=leaderboard`
    const focusInnings = currentInnings(match)
    const battingTeam = predictionOver? match.teams.find((team) => team.id === predictionOver.innings.battingTeamId): focusInnings? match.teams.find((team) => team.id === focusInnings.battingTeamId): null

    const openPrediction = predictionOver? predictions.find((prediction) =>
        prediction.inningsId === predictionOver.innings.id && prediction.overNumber === predictionOver.overNumber): undefined

    const openOverBalls = predictionOver? balls.filter((ball) =>
        ball.inningsId === predictionOver.innings.id && ball.over === predictionOver.overNumber): []
    const openOverRuns = openOverBalls.reduce((sum, ball) => sum + ball.runs, 0)

    const sortedPredictions = [...predictions].sort((a, b) => {
        if(b.overNumber !== a.overNumber) return b.overNumber - a.overNumber
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    
    const settled = predictions.filter((prediction) => prediction.status === 'settled').sort((a, b) =>
        new Date(b.settledAt ?? b.createdAt).getTime() -
        new Date(a.settledAt ?? a.createdAt).getTime(),
    )
    const lastSettled = settled[0]
    const totalPoints = settled.reduce((sum, prediction) => sum + (prediction.points ?? 0), 0)

    const rulesDialog = (
        <Dialog open={rulesOpen} onClose={() => setRulesOpen(false)} title="How predictions work" description="Call the runs for the next over and earn points when it is done." footer={
            <Button variant="subtle" size="md" onClick={() => setRulesOpen(false)}>
                Got it
            </Button>}>
            <ol className="list-decimal space-y-2.5 pl-4 text-sm leading-relaxed text-muted">
                <li>
                    The window opens for the next over of the live innings.
                </li>
                <li>
                  Pick the bucket you think the over will land in: 0-5, 6-10 or 11+ runs. Extras count
                  towards the over total.
                </li>
                <li>
                    The window locks the moment the first ball of that over is bowled.
                </li>
                <li>
                    When the over is complete, an exact call earns 10 points (3 points for an adjacent bucket) on the match leaderboard.
                </li>
                <li>
                    Each account gets one prediction per over, per innings.
                </li>
            </ol>
        </Dialog>
    )

    const historyCard = user && predictions.length > 0? (
        <Card className="overflow-hidden">
            <div className="border-b border-line px-4 py-3 sm:px-5">
                <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                    Your calls
                </p>
            </div>
            <ul className="divide-y divide-line">
                {sortedPredictions.map((prediction) => (
                    <PredictionRow key={prediction.id} prediction={prediction} />
                ))}
            </ul>
        </Card>
    ): null

    const upcomingState = (
    <>
    <ClosedPanel title="Predictions open at the first ball" description={`The window for over 1 of ${match.teams[0].shortName} vs ${match.teams[1].shortName} opens as soon as the innings begins. Exact calls are worth 10 points.`}>
        {!user? (
            <>
            <Link href={`/login?next=${encodeURIComponent(predictHref)}`} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                Sign in
            </Link>
            <Link href={`/signup?next=${encodeURIComponent(predictHref)}`} className={buttonClasses({ variant: 'outline', size: 'md' })}>
                Create account
            </Link>
            </>
        ): null}
    </ClosedPanel>
    </>
    )

    const closedState = (
    <>
    <ClosedPanel title="Predictions are closed" description="This match is finished, so the prediction window is shut. Points from your settled calls are on the leaderboard.">
        <Link href={leaderboardHref} className={buttonClasses({ variant: 'outline', size: 'md' })}>
            <Trophy className="size-4" aria-hidden="true" />
            View leaderboard
        </Link>
    </ClosedPanel>
    </>
    )

    if(match.status === 'upcoming'){
    return (
        <div className="mx-auto max-w-3xl space-y-5">
            {upcomingState}
            {historyCard}
            {rulesDialog}
        </div>
    )}

    if(match.status === 'completed' || !predictionOver){
    return (
        <div className="mx-auto max-w-3xl space-y-5">
            {closedState}
            {historyCard}
            {rulesDialog}
        </div>
    )}

    if(authStatus === 'loading'){
    return (
        <div className="mx-auto max-w-3xl space-y-4" aria-hidden="true">
            <Skeleton className="h-36 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
        </div>
    )}

    if(!user){
    return (
        <div className="mx-auto max-w-3xl space-y-5">
        <Card className="flex flex-col items-center px-5 py-9 text-center sm:px-8 sm:py-12">
            <span className="flex size-12 items-center justify-center rounded-xl bg-orchid/20 text-orchid-soft">
                <Target className="size-5" aria-hidden="true" />
            </span>
            <h2 className="font-display mt-4 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
                Sign in to call over {predictionOver.overNumber}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                Predictions are tied to your account, so every fan gets one call per over and every point lands on the leaderboard under their name.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href={`/login?next=${encodeURIComponent(predictHref)}`} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                    Sign in
                </Link>
                <Link href={`/signup?next=${encodeURIComponent(predictHref)}`} className={buttonClasses({ variant: 'outline', size: 'md' })}>
                    Create account
                </Link>
            </div>
        </Card>
        <Card className="px-4 py-4 sm:px-5">
            <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                How scoring works
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Call whether the next over will produce 0–5, 6–10 or 11+ runs. An exact call earns 10 points (3 points for an adjacent bucket) once the over is complete. One prediction per fan, per over.
            </p>
        </Card>
        {rulesDialog}
        </div>
    )
}

const moveSelection = (index: number) => {
    const option = PREDICTION_BUCKETS[index]
    setSelected(option.value)
    optionRefs.current[index]?.focus()
}

const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = PREDICTION_BUCKETS.length
    let nextIndex: number | null = null
    if(event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % count
    else if(event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + count) % count
    else if(event.key === 'Home') nextIndex = 0
    else if(event.key === 'End') nextIndex = count - 1
    if(nextIndex === null) return
    event.preventDefault()
    moveSelection(nextIndex)
}

const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if(!predictionOver || !selected || submitting) return
    const input = {
        innings: predictionOver.innings.number,
        over: predictionOver.overNumber,
        bucket: selected,
    }
    const validationError = validatePrediction(input)
    if(validationError){
        setFeedback({ tone: 'error', message: validationError })
        return
    }
    setSubmitting(true)
    setFeedback(null)
    try {
        const prediction = await api.predictions.submit(match.id, input)
        registerPrediction(prediction)
        setSelected(null)
        setFeedback({
            tone: 'success',
            message: `Locked in — you called ${bucketLabel(prediction.bucket)} runs for over ${prediction.overNumber}.`,
        })
    } 
    catch (err){
        setFeedback({ tone: 'error', message: errorMessage(err) })
    } 
    finally {
        setSubmitting(false)
    }
}

    return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
            {lastSettled? (
                <Card key={lastSettled.id} className="animate-rise border-jade/40 bg-jade/6 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', (lastSettled.points ?? 0) > 0? 'bg-jade/20 text-jade-soft': 'bg-field text-muted',
                            )}>
                                {(lastSettled.points ?? 0) > 0? (
                                    <Trophy className="size-4" aria-hidden="true" />
                                ): (
                                    <Target className="size-4" aria-hidden="true" />
                                )}
                            </span>
                        <div>
                            <p className="font-display text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
                                Over {lastSettled.overNumber} settled
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground">
                                Over {lastSettled.overNumber} went for{' '}
                                <span className="font-semibold">
                                    {lastSettled.actualRuns ?? 0} runs
                                </span> (
                                {bucketLabel(bucketForRuns(lastSettled.actualRuns ?? 0))} bucket). You called{' '}{bucketLabel(lastSettled.bucket)}.
                            </p>
                        </div>
                    </div>
                    <span className={cn('font-display font-numeric shrink-0 rounded-full px-3 py-1 text-sm font-bold', (lastSettled.points ?? 0) > 0? 'bg-jade text-background': 'bg-field text-muted')}>
                        {(lastSettled.points ?? 0) > 0 ? `+${lastSettled.points} pts` : '0 pts'}
                    </span>
                </div>
            </Card>
            ): null}
            <Card className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-5 sm:px-5">
                    <div>
                        <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
                            Predictions
                        </p>
                        <h2 className="font-display mt-1 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
                            Call over {predictionOver.overNumber}
                        </h2>
                        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
                            How many runs will {battingTeam?.name ?? 'the batting side'} score in over{' '}{predictionOver.overNumber}? The window locks when the first ball of the over is bowled.
                        </p>
                    </div>
                    <div className="shrink-0 text-right">
                        <p className="text-[10px] font-semibold tracking-[0.14em] text-subtle uppercase">
                            Your points
                        </p>
                        <p className="font-display font-numeric mt-1 text-3xl leading-none font-extrabold text-jade-soft">
                            {formatPoints(totalPoints)}
                        </p>
                    </div>
                </div>
                <div className="p-4 sm:p-5">
                    {openPrediction? (
                        <div className="rounded-lg border border-jade/40 bg-jade/[0.07] p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <span className="flex size-9 items-center justify-center rounded-lg bg-jade/20 text-jade-soft">
                                        <Lock className="size-4" aria-hidden="true" />
                                    </span>
                                    <div>
                                    <p className="font-display text-[11px] font-semibold tracking-[0.16em] text-jade-soft uppercase">
                                        {openPrediction.status === 'pending'? 'Locked in': 'Over under way'}
                                    </p>
                                    <p className="mt-0.5 text-sm text-foreground">
                                        You called{' '}
                                        <span className="font-semibold">
                                            {bucketLabel(openPrediction.bucket)} runs
                                        </span>{' '}
                                        for over {openPrediction.overNumber}.
                                    </p>
                                </div>
                            </div>
                            <Badge tone="jade">{bucketLabel(openPrediction.bucket)} runs</Badge>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-muted">
                            {openPrediction.status === 'pending'? 'Waiting for the first ball of the over. Points land as soon as the over is complete.': openOverBalls.length > 0? `Over ${openPrediction.overNumber} is in progress — ${openOverRuns} run${openOverRuns === 1 ? '' : 's'} so far.`: 'Over in progress. Points land as soon as it is complete.'}
                        </p>
                        {openOverBalls.length > 0? (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {openOverBalls.map((ball) => (
                                    <BallChip key={ball.seq} ball={ball} size="sm" />
                                ))}
                            </div>
                        ): null}
                        </div>
                    ): (
                        <form onSubmit={handleSubmit} noValidate>
                            <div role="radiogroup" aria-label={`Runs in over ${predictionOver.overNumber}`} className="grid gap-2.5 sm:grid-cols-3">
                                {PREDICTION_BUCKETS.map((option, index) => {
                                    const checked = selected === option.value
                                    return (
                                    <button key={option.value} ref={(node) => {   optionRefs.current[index] = node }} type="button" role="radio" aria-checked={checked} tabIndex={checked || (!selected && index === 0) ? 0 : -1} onClick={() => setSelected(option.value)} onKeyDown={(event) => handleOptionKeyDown(event, index)} className={cn('rounded-lg border p-3.5 text-left transition-colors', checked? 'border-jade bg-jade/10': 'border-line bg-surface-raised hover:border-line-strong hover:bg-field')}>
                                        <span className="flex items-start justify-between gap-2">
                                            <span className={cn('font-display font-numeric text-3xl leading-none font-extrabold tracking-tight',checked? 'text-jade-soft': 'text-foreground')}>
                                                {option.label}
                                            </span>
                                            <span aria-hidden="true" className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors', checked? 'border-jade bg-jade text-background': 'border-line-strong text-transparent')}>
                                                <Check className="size-3.5" strokeWidth={3} />
                                            </span>
                                        </span>
                                        <span className="mt-1.5 block text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
                                            runs in the over
                                        </span>
                                        <span className="mt-1.5 block text-[13px] leading-snug text-muted">
                                            {option.hint}
                                        </span>
                                    </button>
                                )})}
                            </div>
                            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <p className="text-xs text-subtle">
                                    One prediction per fan, per over. Exact = 10 pts · Adjacent = 3 pts.
                                </p>
                                <Button type="submit" size="lg" loading={submitting} disabled={!selected} className="w-full sm:w-auto">
                                    {submitting? 'Locking in…': 'Lock in prediction'}
                                </Button>
                            </div>
                        </form>
                    )}
                    {feedback? (
                        <div role={feedback.tone === 'error' ? 'alert' : 'status'} className={cn('mt-4 flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed', feedback.tone === 'error'? 'border-citrus/50 bg-citrus/10 text-citrus': 'border-jade/50 bg-jade/10 text-jade-soft')}>
                            {feedback.tone === 'error' ? (
                                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            ): (
                                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            )}
                            <p>{feedback.message}</p>
                        </div>
                    ): null}
                </div>
            </Card>
            {historyCard ?? (
                <Card className="px-4 py-4 sm:px-5">
                    <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                        Your calls
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                        No predictions yet. Your over-by-over calls will show up here with their points as overs settle.
                    </p>
                </Card>
            )}
        </div>
        <aside className="min-w-0 space-y-5">
            <Card className="p-4 sm:p-5">
                <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                    Scoring
                </p>
                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-muted">
                    <li className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-jade" />
                            Exact bucket earns 
                        <span className="font-semibold text-foreground">
                            10 points
                        </span> 
                        (3 points for adjacent).
                    </li>
                    <li className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-jade" />
                        Window locks when the first ball of over {predictionOver.overNumber} is bowled.
                    </li>
                    <li className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-jade" />
                        One call per fan, per over, per innings.
                    </li>
                </ul>
                <Button variant="subtle" size="sm" className="mt-4 w-full" onClick={() => setRulesOpen(true)}>
                    How predictions work
                </Button>
            </Card>
            <Card className="p-4 sm:p-5">
                <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                    Points update
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                    Settled overs add points to the live match leaderboard. Open it any time to see where you stand.
                </p>
                <Link href={leaderboardHref} className="mt-3 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-orchid-soft transition-colors hover:text-foreground">
                    <Trophy className="size-4" aria-hidden="true" />
                    View leaderboard
                </Link>
            </Card>
        </aside>
        {rulesDialog}
    </div>
    )
}