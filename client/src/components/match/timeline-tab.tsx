'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, CircleSlash, ListOrdered } from 'lucide-react'
import { errorMessage } from '@/lib/api/errors'
import type { BallEvent, InningsSummary, OutcomeFilter, OverGroup } from '@/lib/api/types'
import { useMatchRoom } from '@/hooks/use-match-room'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorPanel, Skeleton } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { BallChip } from './bits'
import { FeedStatusChip } from './feed-status'
import { FILTERS } from '@/lib/constant'

const pillClass = (active: boolean) => cn('h-8 rounded-full border px-3 text-xs font-semibold tracking-wider uppercase transition-colors', active? 'border-jade/60 bg-jade/15 text-jade-soft': 'border-line text-muted hover:border-line-strong hover:text-foreground')

const isExtra = (ball: BallEvent) => ball.outcome === 'wide' || ball.outcome === 'noball' || ball.outcome === 'bye' || ball.outcome === 'legbye'

export function TimelineTab(){
    const { match, balls, isBallsLoading, ballsError, feedStatus, refresh } = useMatchRoom()
    const [inningsFilter, setInningsFilter] = useState<string | null>(null)
    const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all')
    const [newThresholdSeq, setNewThresholdSeq] = useState<number | null>(null)
    const latestRef = useRef<HTMLLIElement>(null)

    const inningsOptions = useMemo<InningsSummary[]>(() => {
        if(!match) return []
        const seen = new Map<string, InningsSummary>()
        for(const ball of balls){
            const summary = match.innings.find((innings) => innings.id === ball.inningsId)
            if(summary && !seen.has(summary.id)) seen.set(summary.id, summary)
        }
        return Array.from(seen.values()).sort((a, b) => a.number - b.number)
    }, [balls, match])

    const latestInningsId = inningsOptions[inningsOptions.length - 1]?.id ?? null
    const resolvedInnings = inningsFilter === 'all'? 'all': (inningsFilter ?? latestInningsId)

    // Deliveries that arrive after the first load are flagged as new and animate in once.
    useEffect(() => {
        if(newThresholdSeq !== null || isBallsLoading || balls.length === 0) return
        setNewThresholdSeq(balls.reduce((max, ball) => Math.max(max, ball.seq), 0))
    }, [balls, isBallsLoading, newThresholdSeq])

    const filteredBalls = useMemo(() => {
        return balls.filter((ball) => {
            if(resolvedInnings && resolvedInnings !== 'all' && ball.inningsId !== resolvedInnings) return false
            if(outcomeFilter === 'boundaries') return ball.outcome === 'four' || ball.outcome === 'six'
            if(outcomeFilter === 'wickets') return ball.isWicket
            return true
        })
    }, [balls, resolvedInnings, outcomeFilter])

    const groups = useMemo<OverGroup[]>(() => {
        const byOver = new Map<string, BallEvent[]>()
        const lastOverByInnings = new Map<string, number>()
        for(const ball of balls){
            lastOverByInnings.set(ball.inningsId, Math.max(lastOverByInnings.get(ball.inningsId) ?? 0, ball.over))
        }
        for(const ball of filteredBalls){
            const key = `${ball.inningsId}:${ball.over}`
            const list = byOver.get(key)
            if(list) list.push(ball)
            else byOver.set(key, [ball])
        }
        return Array.from(byOver.values())
            .map((overBalls) => {
                const orderedBalls = [...overBalls].sort((a, b) => b.seq - a.seq)
                const sample = orderedBalls[0]
                const over = sample.over
                const fullOver = balls.filter((ball) => ball.inningsId === sample.inningsId && ball.over === over)
                const legal = fullOver.filter((ball) => ball.isLegal).length
                const inningsSummary = match?.innings.find((innings) => innings.id === sample.inningsId)
                const isFinalOverOfCompletedInnings = inningsSummary?.status === 'completed' && lastOverByInnings.get(sample.inningsId) === over
                return {
                    over,
                    runs: fullOver.reduce((sum, ball) => sum + ball.runs, 0),
                    wickets: fullOver.filter((ball) => ball.isWicket).length,
                    complete: legal >= 6 || isFinalOverOfCompletedInnings,
                    balls: orderedBalls,
                }
            })
            .sort((a, b) => (b.balls[0]?.seq ?? 0) - (a.balls[0]?.seq ?? 0))
    }, [filteredBalls, balls, match])

    const latestSeq = filteredBalls[filteredBalls.length - 1]?.seq ?? null
    const newCount = newThresholdSeq === null? 0: filteredBalls.filter((ball) => ball.seq > newThresholdSeq).length

    if(!match) return null

    if(match.status === 'upcoming'){
        return <EmptyState icon={ListOrdered} title="First ball not bowled" description="Deliveries will appear here in order the moment play begins — boundaries, wickets and extras colour-coded." />
    }

    const jumpToLatest = () => {
        latestRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }

    return (
    <div>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
                <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
                    Ball-by-ball
                </p>
                <h2 className="font-display mt-1 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
                    The delivery log
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-muted">
                    Latest deliveries first, over by over. Boundaries, wickets and extras are colour-coded.
                </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                {match.status === 'live'? <FeedStatusChip status={feedStatus} />: null}
                {newCount > 0? (
                    <Button variant="outline" size="sm" onClick={jumpToLatest}>
                    <ArrowUp className="size-3.5" aria-hidden="true" />
                        Latest · {newCount} new
                    </Button>
                ): null}
            </div>
        </div>
        {inningsOptions.length > 1 || outcomeFilter !== 'all' ? (
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {inningsOptions.length > 1? (
                    <div role="group" aria-label="Innings" className="flex flex-wrap gap-1.5">
                        {inningsOptions.map((innings) => {
                            const team = match.teams.find((candidate) => candidate.id === innings.battingTeamId)
                            const active = resolvedInnings === innings.id
                            return (
                            <button key={innings.id} type="button" aria-pressed={active} onClick={() => setInningsFilter(innings.id)} className={pillClass(active)}>
                                {innings.number === 1? '1st': '2nd'} innings · {team?.shortName ?? '-'}
                            </button>
                            )
                        })}
                        <button type="button" aria-pressed={inningsFilter === 'all'} onClick={() => setInningsFilter('all')} className={pillClass(inningsFilter === 'all')}>
                            Both
                        </button>
                    </div>
                ): (
                <span />
                )}
                <div role="group" aria-label="Filter deliveries" className="flex flex-wrap gap-1.5">
                    {FILTERS.map((filter) => (
                        <button key={filter.value} type="button" aria-pressed={outcomeFilter === filter.value} onClick={() => setOutcomeFilter(filter.value)} className={pillClass(outcomeFilter === filter.value)}>
                            {filter.label}
                        </button>
                    ))}
                </div>
            </div>
        ): null}
        {isBallsLoading? (
            <div className="space-y-3" aria-hidden="true">
                {[0, 1, 2, 3].map((row) => (
                    <div key={row} className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4">
                        <Skeleton className="size-9 shrink-0" />
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-4 w-3/4" />
                        </div>
                    </div>
                ))}
            </div>
        ): ballsError? (
            <ErrorPanel title="Could not load deliveries" message={errorMessage(ballsError)} onRetry={refresh}/>
        ): groups.length === 0? (
            <EmptyState compact icon={CircleSlash} title="Nothing matches this filter" description="No deliveries fit the current filters. Switch innings or show every delivery." action={
                <Button variant="subtle" size="sm" onClick={() => {   setOutcomeFilter('all')   
                setInningsFilter(null)
                }}>
                    Reset filters
                </Button> }/>
            ): (
            <div className="space-y-5">
                {groups.map((group) => (
                    <section key={`${group.balls[0]?.inningsId ?? resolvedInnings}-${group.over}`} aria-label={`Over ${group.over}`}>
                        <div className="flex items-center gap-3 pb-2">
                            <h3 className="font-display text-xs font-bold tracking-[0.16em] text-muted uppercase">
                                Over {group.over}
                            </h3>
                            <span aria-hidden="true" className="h-px flex-1 bg-line" />
                            <p className="font-numeric text-xs text-subtle">
                                {group.runs} run{group.runs === 1? '': 's'}
                                {group.wickets > 0? ` · ${group.wickets} wkt${group.wickets === 1? '': 's'}`: ''}
                                {!group.complete ? ' · in progress' : ''}
                            </p>
                        </div>
                        <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                            {group.balls.map((ball) => {
                                const isLatest = ball.seq === latestSeq
                                const isNew = newThresholdSeq !== null && ball.seq > newThresholdSeq
                                const isBoundary = ball.outcome === 'four' || ball.outcome === 'six'
                                return (
                                <li key={ball.seq} ref={isLatest ? latestRef : undefined} className={cn('flex items-start gap-3 px-3 py-3 sm:px-4', isNew && 'animate-ball-in', ball.isWicket && 'bg-orchid/7', !ball.isWicket && isBoundary && 'bg-citrus/5')}>
                                    <BallChip ball={ball} size="md" className="mt-0.5" />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                            <span className="font-display font-numeric text-[13px] font-bold tracking-wide text-muted uppercase">
                                                {ball.overLabel}
                                            </span>
                                            {ball.isWicket? (
                                            <Badge tone="orchid">Wicket</Badge>) :ball.outcome === 'four'? (<Badge tone="citrus">Four</Badge>): ball.outcome === 'six'? (<Badge tone="citrus">Six</Badge>): isExtra(ball)? (<Badge tone="violet">Extra</Badge>): null}
                                            {isLatest && match.status === 'live'? <Badge tone="jade">Latest</Badge>: null}
                                        </div>
                                        <p className="mt-1 text-sm leading-relaxed text-foreground">{ball.text}</p>
                                        {ball.isWicket && ball.wicketText? (
                                            <p className="mt-1 text-xs font-medium text-orchid-soft">
                                                {ball.batter} {ball.wicketText}
                                            </p>
                                        ): null}
                                        <p className="font-numeric mt-1.5 text-xs text-subtle">
                                            {ball.scoreAfter.runs}/{ball.scoreAfter.wickets} after{' '}
                                            {ball.scoreAfter.overs} overs
                                        </p>
                                    </div>
                                </li>
                            )})}
                        </ol>
                    </section>
                ))}
            </div>
        )}
    </div>
    ) 
}   