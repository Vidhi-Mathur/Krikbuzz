'use client'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, MessageCircle, Radio, Sparkles, Target, Trophy, type LucideIcon } from 'lucide-react'
import { enrichMatchWithBalls, mergeBalls } from '@/lib/api/adapters'
import { api } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { openMatchSocket } from '@/lib/api/socket'
import type { BallsState } from '@/lib/api/types'
import { formatLongDate } from '@/lib/format'
import { currentInnings, lastOverFromBalls, openPredictionOver } from '@/lib/match'
import { useMatches } from '@/hooks/use-matches'
import { buttonClasses } from '@/components/ui/button'
import { Card, EmptyState, ErrorPanel, Skeleton } from '@/components/ui/card'
import { LiveSnapshot, ScoreboardHero } from '@/components/match/scoreboard'
import { MatchCard } from '@/components/match/match-card'
import { cn } from '@/lib/utils'

function SectionHeader({ id, eyebrow, title, description }: { id: string, eyebrow: string, title: string, description?: string }){
return (
    <div className="mb-4">
        <div className="flex items-center gap-3">
            <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
                {eyebrow}
            </p>
            <span aria-hidden="true" className="rule-fade h-px flex-1" />
        </div>
        <h2 id={id} className="font-display mt-1.5 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
            {title}
        </h2>
        {description? 
            <p className="mt-1.5 max-w-xl text-sm text-muted">
                {description}
            </p>
        : null}
    </div>
)}

function HeroSkeleton(){
return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]" aria-hidden="true">
        <div className="rounded-lg border border-line bg-surface p-5">
            <div className="flex items-center gap-3">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-3.5 w-40" />
            </div>
            <div className="mt-6 flex items-center gap-4">
                <Skeleton className="size-12 rounded-lg" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-11 w-28" />
            </div>
            <div className="mt-5 flex items-center gap-4">
                <Skeleton className="size-12 rounded-lg" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-11 w-28" />
            </div>
            <Skeleton className="mt-6 h-16 w-full rounded-lg" />
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
            <Skeleton className="h-3.5 w-24" />
            <div className="mt-4 space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-3/5" />
            </div>
            <Skeleton className="mt-6 h-9 w-full" />
        </div>
    </div>
)}

const emptySubscribe = () => () => {}
const getServerTodayLabel = () => ''
let cachedDayKey = ''
let cachedDayLabel = ''
function getTodayLabel() {
    const key = new Date().toDateString()
    if (key !== cachedDayKey) {
        cachedDayKey = key
        cachedDayLabel = formatLongDate(new Date())
    }
    return cachedDayLabel
}

export function HomeScreen(){
    const todayLabel = useSyncExternalStore(emptySubscribe, getTodayLabel, getServerTodayLabel)
    const { matches, error, isLoading, mutate } = useMatches()
    const liveMatch = matches.find((match) => match.status === 'live') ?? null
    const upcoming = matches.filter((match) => match.status === 'upcoming')
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    const completed = matches.filter((match) => match.status === 'completed')
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())

    const liveMatchId = liveMatch?.id ?? null
    const liveMatchIsLive = liveMatch?.status === 'live'

    const { data: liveBalls, mutate: mutateLiveBalls } = useSWR<BallsState>(
        liveMatchId ? ['balls', liveMatchId] : null,
        () => api.balls.list(liveMatchId!, 0),
        { revalidateOnFocus: false, keepPreviousData: true },
    )

    const liveBallsRef = useRef(liveBalls)

    useEffect(() => {
        liveBallsRef.current = liveBalls
    }, [liveBalls])

    useEffect(() => {
        if(!liveMatchId || !liveMatchIsLive) return
        const since = liveBallsRef.current?.lastSeq ?? 0
        const socket = openMatchSocket(liveMatchId, since, {
            onStatus: () => {},
            onReplay: (replayed) => {
                void mutateLiveBalls((current) => mergeBalls(current, replayed), { revalidate: false })
            },
            onEvent: (event) => {
                if(event.type === 'ball'){
                    void mutateLiveBalls((current) => mergeBalls(current, [event.ball]), { revalidate: false })
                    if(event.match){
                        const nextMatch = event.match
                        void mutate((list) => (list ? list.map((item) => (item.id === liveMatchId ? nextMatch : item)) : list), { revalidate: false })
                    }
                }
                else if(event.type === 'commentary'){
                    void mutateLiveBalls((current) => {
                        if(!current) return current
                        return {
                            ...current,
                            balls: current.balls.map((ball) => (ball.seq === event.seq ? { ...ball, text: event.content } : ball)),
                        }
                    }, { revalidate: false })
                }
                else if(event.type === 'match_update'){
                    const nextMatch = event.match
                    void mutate((list) => (list ? list.map((item) => (item.id === liveMatchId ? nextMatch : item)) : list), { revalidate: false })
                    const firstInn = nextMatch.innings[0]
                    if(nextMatch.innings.length === 1 && firstInn && firstInn.legalBalls === 0 && firstInn.runs === 0){
                        void mutateLiveBalls({ balls: [], lastSeq: 0 }, { revalidate: false })
                    }
                }
            },
        })
        return () => socket.close()
    }, [liveMatchId, liveMatchIsLive, mutate, mutateLiveBalls])

    const enrichedLiveMatch = liveMatch ? enrichMatchWithBalls(liveMatch, liveBalls?.balls ?? []) : null
    const liveInnings = currentInnings(enrichedLiveMatch)
    const lastOver = lastOverFromBalls(liveBalls?.balls ?? [], liveInnings?.id)
    const predictionOver = openPredictionOver(enrichedLiveMatch)

    const features: Array<{href: string, icon: LucideIcon, tone: string, title: string, copy: string }> = liveMatch? [{
        href: `/matches/${liveMatch.id}?tab=predict`,
        icon: Target,
        tone: 'bg-orchid/20 text-orchid-soft',
        title: 'Call the over',
        copy: 'Pick the run bucket for the next over. Exact calls bank 10 points (3 for adjacent).',
        }, {
        href: `/matches/${liveMatch.id}?tab=leaderboard`,
        icon: Trophy,
        tone: 'bg-citrus/15 text-citrus',
        title: 'Climb the board',
        copy: 'See where you stand as points settle over by over.',
        }, {
        href: `/matches/${liveMatch.id}?tab=ask`,
        icon: Sparkles,
        tone: 'bg-violet/15 text-violet',
        title: 'Ask the match',
        copy: 'Get straight answers grounded in what has actually happened.',
    }]: []

    return (
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-6 sm:px-6 sm:pt-9">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div className="max-w-2xl">
                    <p className="font-display text-xs font-semibold tracking-[0.2em] text-orchid-soft uppercase">
                        Krikbuzz Live · Match Centre
                    </p>
                    <h1 className="font-display mt-2 text-4xl leading-[0.92] font-extrabold tracking-tight text-balance text-foreground uppercase sm:text-6xl">
                        The match, ball by ball.
                    </h1>
                </div>
                <p className="text-sm text-muted">
                    {todayLabel}
                </p>
            </header>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
              Follow the live score, call the next over, climb the leaderboard and talk cricket with the Krikbuzz room - all in one place.
            </p>
            <section aria-labelledby="live-heading" className="mt-7">
                <SectionHeader id="live-heading" eyebrow="Live now" title="On the field" description="The featured match, updating ball by ball when you step inside." />
                {isLoading? (
                    <HeroSkeleton />
                ): error && matches.length === 0? (
                    <ErrorPanel title="Could not load matches" message={errorMessage(error)} onRetry={() => void mutate()} />
                ): enrichedLiveMatch? (
                    <>
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                        <ScoreboardHero match={enrichedLiveMatch} actions={
                            <>
                            <Link href={`/matches/${enrichedLiveMatch.id}`} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                                Open match centre
                                <ArrowRight className="size-4" aria-hidden="true" />
                            </Link>
                            {predictionOver ? (
                                <Link href={`/matches/${enrichedLiveMatch.id}?tab=predict`} className={buttonClasses({ variant: 'outline', size: 'md' })}>
                                    <Target className="size-4" aria-hidden="true" />
                                    Predict over {predictionOver.overNumber}
                                </Link>
                            ): null}
                            </>}
                        />
                        <LiveSnapshot innings={liveInnings} lastOver={lastOver} />
                    </div>
                    {features.length > 0 ? (
                        <div className="mt-5 grid gap-3 sm:grid-cols-3">
                            {features.map((feature) => {
                                const Icon = feature.icon
                                return (
                                <Link key={feature.title} href={feature.href} className="group flex items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface-raised">
                                    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-[8px]', feature.tone)}>
                                        <Icon className="size-4.5" aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="font-display block text-base leading-none font-bold tracking-wide text-foreground uppercase">
                                            {feature.title}
                                        </span>
                                        <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">
                                            {feature.copy}
                                        </span>
                                    </span>
                                </Link>
                            )})}
                        </div>
                    ): null}
                    </>
                ): (
                    <EmptyState icon={Radio} title="No live match right now" description="The featured match has finished or has not started yet. The fixtures and recent results below are up to date." />
                )}
            </section>
            {upcoming.length > 0 ? (
            <section className="mt-10" aria-labelledby="upcoming-heading">
                <SectionHeader id="upcoming-heading" eyebrow="Fixtures" title="Up next" />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {upcoming.map((match) => (
                        <MatchCard key={match.id} match={match} />
                    ))}
                </div>
            </section>
            ): null}
            {completed.length > 0 ? (
            <section className="mt-10" aria-labelledby="completed-heading">
                <SectionHeader id="completed-heading" eyebrow="Results" title="Recent finishes" />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {completed.map((match) => (
                        <MatchCard key={match.id} match={match} />
                    ))}
                </div>
            </section>
            ): null}
            {!isLoading && !error && matches.length === 0? (
            <div className="mt-8">
                <Card className="p-4">
                    <EmptyState icon={MessageCircle} compact title="No matches yet" description="Once the Krikbuzz feed publishes a fixture, it will appear here."/>
                </Card>
            </div>
            ) : null}
        </div>
    )
}