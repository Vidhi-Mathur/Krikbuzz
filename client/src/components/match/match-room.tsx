'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronDown, ChevronLeft, LayoutGrid, ListOrdered, MessagesSquare, SearchX, Sparkles, Swords, Target, Trophy,} from 'lucide-react'
import { errorMessage } from '@/lib/api/errors'
import type { DropdownItem, Match, TabLinkItem } from '@/lib/api/types'
import { formatFixtureTime } from '@/lib/format'
import { inningsForTeam, scoreText } from '@/lib/match'
import { MatchRoomProvider, useMatchRoom } from '@/hooks/use-match-room'
import { Badge } from '@/components/ui/badge'
import { buttonClasses } from '@/components/ui/button'
import { EmptyState, ErrorPanel, Skeleton } from '@/components/ui/card'
import { Dropdown } from '@/components/ui/dropdown'
import { TabLinks } from '@/components/ui/tab-links'
import { LivePill, TeamMonogram } from './bits'
import { FeedStatusChip } from './feed-status'
import { matchTabHref, parseMatchTab, type MatchTab } from './match-tabs'
import { OverviewTab } from './overview-tab'
import { TimelineTab } from './timeline-tab'
import { PredictionTab } from './prediction-tab'
import { LeaderboardTab } from './leaderboard-tab'
import { ChatTab } from './chat-tab'
import { AskTab } from './ask-tab'

export function MatchRoom({ matchId, initialTab }: { matchId: string; initialTab: MatchTab }){
    return (
        <MatchRoomProvider matchId={matchId}>
            <MatchRoomContent initialTab={initialTab} />
        </MatchRoomProvider>
    )
}

function MatchSwitcher({ matches, current }: { matches: Match[]; current: Match }){
    const router = useRouter()
    const items: DropdownItem[] = matches.map((match) => ({
        id: match.id,
        selected: match.id === current.id,
        label: `${match.teams[0].shortName} vs ${match.teams[1].shortName}`,
        description:
        match.status === 'live'? `Live · ${match.statusText}`: match.status === 'completed'? `Final · ${match.resultText ?? 'Completed'}`: [match.matchNumber, formatFixtureTime(match.startTime)].filter(Boolean).join(' · '),
        onSelect: () => router.push(matchTabHref(match.id, 'overview')),
    }))

    return (
        <Dropdown align="end" menuLabel="Switch match" items={items} trigger={(triggerProps) => (
            <button {...triggerProps} type="button" aria-label={`Switch match — currently ${current.title}`} className={buttonClasses({ variant: 'subtle', size: 'sm' })}>
                <Swords className="size-4 text-muted" aria-hidden="true" />
                <span className="hidden sm:inline">Switch match</span>
                <span className="sm:hidden">Match</span>
                <ChevronDown className="size-4 text-muted" aria-hidden="true" />
            </button>
        )} />
    )
}

function ScoreStrip({ match }: { match: Match }) {
    return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {match.teams.map((team) => {
        const innings = inningsForTeam(match, team.id)
        return (
            <span key={team.id} className="inline-flex items-center gap-2">
                <TeamMonogram team={team} size="sm" />
                <span className="font-display text-sm font-bold tracking-wide text-muted uppercase">
                    {team.shortName}
                </span>
                {innings? (
                <>
                <span className="font-display font-numeric text-2xl leading-none font-extrabold text-foreground">
                    {scoreText(innings)}
                </span>
                <span className="font-numeric text-xs text-subtle">({innings.oversLabel})</span>
                </>
                ): null}
            </span>
        )
        })}
        {match.status === 'live' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-jade-soft">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-jade" />
                {match.statusText}
            </span>
        ): match.status === 'completed' && match.resultText? (
            <span className="text-xs font-medium text-muted">
                {match.resultText}
            </span>
        ): (
            <span className="text-xs font-medium text-muted">   {formatFixtureTime(match.startTime)}
            </span>
        )}
    </div>
    )
}

function RoomSkeleton() {
    return (
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-6 sm:px-6" aria-hidden="true">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-4 h-9 w-72 max-w-full" />
            <Skeleton className="mt-3 h-4 w-56" />
            <div className="mt-5 flex gap-3">
                <Skeleton className="h-8 w-40" />
                <Skeleton className="h-8 w-40" />
            </div>
            <Skeleton className="mt-6 h-10 w-full" />
            <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                <Skeleton className="h-80 w-full rounded-lg" />
                <Skeleton className="h-64 w-full rounded-lg" />
            </div>
        </div>
    )
}

export function MatchRoomFallback() {
    return <RoomSkeleton />
}

function MatchRoomContent({ initialTab }: { initialTab: MatchTab }){
    const searchParams = useSearchParams()
    const { match, matches, matchesError, isMatchLoading, notFound, feedStatus, refresh } = useMatchRoom()
    const requestedTab = searchParams.get('tab')
    const activeTab: MatchTab = requestedTab === null ? initialTab : parseMatchTab(requestedTab)

    if(isMatchLoading && !match) return <RoomSkeleton />

    if(matchesError && !match){
        return (
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
            <ErrorPanel title="Could not load this match" message={errorMessage(matchesError)} onRetry={refresh} />
        </div>
        )
    }

    if(!match){
        return (
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
            {notFound || !isMatchLoading? (
                <EmptyState icon={SearchX} title="Match not found" description="This match may have been removed or the link is mistyped. Head back to the match centre to pick a live fixture." action={   
                    <Link href="/" className={buttonClasses({ variant: 'primary', size: 'md' })}>     
                    Back to match centre   
                    </Link> 
                }/>
            ): (
                <RoomSkeleton />
            )}
        </div>
        )
    }

    const tabItems: TabLinkItem[] = [{
        href: matchTabHref(match.id, 'overview'), label: 'Overview', icon: LayoutGrid, active: activeTab === 'overview' 
    }, {
        href: matchTabHref(match.id, 'balls'), label: 'Ball-by-ball', icon: ListOrdered, active: activeTab === 'balls'
    }, {
        href: matchTabHref(match.id, 'predict'), label: 'Predict', icon: Target, active: activeTab === 'predict' 
    }, {
        href: matchTabHref(match.id, 'leaderboard'), label: 'Leaderboard', icon: Trophy, active: activeTab === 'leaderboard' 
    }, {
        href: matchTabHref(match.id, 'chat'), label: 'Fan chat', icon: MessagesSquare, active: activeTab === 'chat' 
    }, { 
        href: matchTabHref(match.id, 'ask'), label: 'Ask Match', icon: Sparkles, active: activeTab === 'ask'
    }]

    return (
        <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 sm:pt-6">
                <div className="flex items-center gap-2 text-sm">
                    <Link href="/" className="inline-flex items-center gap-1 rounded-md py-1 text-muted transition-colors hover:text-foreground" >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                        All matches
                    </Link>
                    <span aria-hidden="true" className="text-subtle">
                        /
                    </span>
                    <span className="font-display text-sm font-semibold tracking-wider text-muted uppercase">
                        {match.matchNumber ?? match.title}
                    </span>
                </div>
                <MatchSwitcher matches={matches} current={match} />
            </div>
            <header className="mt-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    {match.status === 'live' ? (
                        <>
                        <LivePill />
                        <FeedStatusChip status={feedStatus} />
                        </>
                    ): match.status === 'completed'? (
                        <Badge tone="outline">Final</Badge>
                    ): (
                        <Badge tone="violet">Upcoming</Badge>
                    )}
                    {match.league ? (
                        <span className="font-display text-xs font-semibold tracking-[0.16em] text-subtle uppercase">
                            {match.league}
                        </span>
                  ): null}
                </div>
                <h1 className="font-display mt-2 text-3xl leading-[0.95] font-extrabold tracking-tight text-balance text-foreground uppercase sm:text-4xl">
                    {match.title}
                </h1>
                {match.venue || match.format ? (
                    <p className="mt-1.5 text-sm text-muted">
                        {[match.venue && match.city ? `${match.venue}, ${match.city}` : match.venue, match.format].filter(Boolean).join(' · ')}
                    </p>
                ): null}
                <ScoreStrip match={match} />
            </header>
            <div className="sticky top-14 z-30 -mx-4 mt-4 border-b border-line bg-background/92 px-4 backdrop-blur-md sm:-mx-6 sm:px-6">
                <TabLinks label="Match sections" items={tabItems} className="-mx-1" />
            </div>
            <div className="pt-5 sm:pt-6">
                {activeTab === 'overview' ? <OverviewTab /> : null}
                {activeTab === 'balls' ? <TimelineTab /> : null}
                {activeTab === 'predict' ? <PredictionTab /> : null}
                {activeTab === 'leaderboard' ? <LeaderboardTab /> : null}
                {activeTab === 'chat' ? <ChatTab /> : null}
                {activeTab === 'ask' ? <AskTab /> : null}
            </div>
        </div>
    )
}