'use client'
import Link from 'next/link'
import { ArrowRight, MessageCircle, Sparkles, Target } from 'lucide-react'
import { useMatchRoom } from '@/hooks/use-match-room'
import { currentInnings, lastOverFromBalls, openPredictionOver } from '@/lib/match'
import { buttonClasses } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/card'
import { BallChip } from './bits'
import { LiveSnapshot, MatchInfoCard, ScoreboardHero } from './scoreboard'

export function OverviewTab(){
  const { match, balls, isBallsLoading } = useMatchRoom()
  if (!match) return null

  const focusInnings = currentInnings(match)
  const lastOver = lastOverFromBalls(balls, focusInnings?.id)
  const latestBall = lastOver?.balls[lastOver.balls.length - 1]
  const predictionOver = openPredictionOver(match)
  const canPredict = match.status === 'live' && predictionOver !== null

    return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
            <ScoreboardHero match={match} actions={
                <>
                    {canPredict && predictionOver ? (
                        <Link href={`/matches/${match.id}?tab=predict`} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                        <Target className="size-4" aria-hidden="true" />
                            Predict over {predictionOver.overNumber}
                        </Link>
                    ): null}
                    <Link href={`/matches/${match.id}?tab=chat`} className={buttonClasses({ variant: canPredict ? 'outline' : 'primary', size: 'md' })} >
                        <MessageCircle className="size-4" aria-hidden="true" />
                        Fan chat
                    </Link>
                    <Link href={`/matches/${match.id}?tab=ask`}
                    className={buttonClasses({ variant: 'outline', size: 'md' })} >
                        <Sparkles className="size-4" aria-hidden="true" />
                        Ask Match
                    </Link>
                </>
            } />
            {match.status !== 'upcoming' ? (
                <Card className="overflow-hidden">
                    <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
                        <div>
                            <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                                {match.status === 'live' ? 'Live deliveries' : 'Last over'}
                            </p>
                            <h2 className="font-display mt-0.5 text-xl leading-none font-bold tracking-wide text-foreground uppercase">
                                Recent balls
                            </h2>
                        </div>
                        <Link href={`/matches/${match.id}?tab=balls`} className="inline-flex shrink-0 items-center gap-1 rounded-md py-1 text-sm font-medium text-orchid-soft transition-colors hover:text-foreground">
                        Full timeline
                        <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                    </div>
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                    {isBallsLoading && !lastOver ? (
                        <div className="flex items-center gap-2" aria-hidden="true">
                            {[0, 1, 2, 3, 4].map((chip) => (
                                <Skeleton key={chip} className="size-9" />
                            ))}
                            <Skeleton className="ml-auto h-3 w-20" />
                        </div>
                    ): lastOver? (
                        <>
                        <div className="flex flex-wrap items-center gap-2">
                            {lastOver.balls.map((ball) => (
                                <BallChip key={ball.seq} ball={ball} size="md" />
                            ))}
                            <span className="font-numeric ml-auto text-xs text-subtle">
                                Over {lastOver.over} · {lastOver.runs} run{lastOver.runs === 1 ? '' : 's'}
                            </span>
                        </div>
                        {latestBall? (
                        <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-muted">
                            <span className="font-numeric mr-1 text-xs font-semibold tracking-wide text-subtle uppercase">
                                {latestBall.overLabel} ·
                            </span>
                            {latestBall.text}
                        </p>
                        ): null}
                        </>
                    ): (
                        <p className="text-sm text-subtle">No deliveries yet.</p>
                    )}
                    </div>
                </Card>
            ): (
                <Card className="px-4 py-4 sm:px-5">
                    <p className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                      Before the first ball
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      The match centre switches to live mode at the first ball. Predictions open then, and
                      the leaderboard fills as overs settle.
                    </p>
                </Card>
            )}
        </div>
        <div className="min-w-0 space-y-5">
            <LiveSnapshot innings={focusInnings} lastOver={lastOver} />
            <MatchInfoCard match={match} />
        </div>
    </div>
    )
}
