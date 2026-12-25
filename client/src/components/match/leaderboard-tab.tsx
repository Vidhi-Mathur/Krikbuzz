'use client'
import Link from 'next/link'
import { RefreshCw, Trophy } from 'lucide-react'
import { errorMessage } from '@/lib/api/errors'
import { formatPoints, initials } from '@/lib/format'
import { useAuth } from '@/hooks/use-auth'
import { useLeaderboard } from '@/hooks/use-match-features'
import { useMatchRoom } from '@/hooks/use-match-room'
import { Badge } from '@/components/ui/badge'
import { Button, buttonClasses } from '@/components/ui/button'
import { Card, EmptyState, ErrorPanel, Skeleton } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const avatarTones = [
  'bg-orchid/30 text-foreground',
  'bg-jade/20 text-jade-soft',
  'bg-violet/15 text-violet',
  'bg-citrus/15 text-citrus',
  'bg-dust/30 text-foreground',
]

function avatarTone(name: string){
    const sum = Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0)
    return avatarTones[sum % avatarTones.length]
}

function rankTone(rank: number){
    if(rank === 1) return 'text-citrus'
    if(rank === 2) return 'text-violet'
    if(rank === 3) return 'text-jade-soft'
    return 'text-subtle'
}

export function LeaderboardTab(){
    const { match } = useMatchRoom()
    const { user, status: authStatus } = useAuth()
    const { entries, error, isLoading, isValidating, mutate } = useLeaderboard(match?.id ?? null)

    if(!match) return null

    const boardHref = `/matches/${match.id}?tab=leaderboard`
    const predictHref = `/matches/${match.id}?tab=predict`
    const hasCurrentUser = entries.some((entry) => entry.isCurrentUser)

    let emptyAction: React.ReactNode = null
    if(match.status === 'live'){
        emptyAction = user ? (
            <Link href={predictHref} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                Call the next over
            </Link>
        ): authStatus !== 'loading'? (
            <Link href={`/login?next=${encodeURIComponent(predictHref)}`} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                Sign in to play
            </Link>
        ): null
    }

    return (
    <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
                <p className="font-display text-[11px] font-semibold tracking-[0.18em] text-orchid-soft uppercase">
                    Leaderboard
                </p>
                <h2 className="font-display mt-1 text-2xl leading-none font-bold tracking-wide text-foreground uppercase sm:text-3xl">
                    Match points
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-muted">
                    Ten points for an exact over call, three for adjacent. Rankings move as each over settles.
                </p>
            </div>
            <Button variant="subtle" size="sm" onClick={() => void mutate()} disabled={isValidating} aria-label="Refresh leaderboard">
                <RefreshCw className={cn('size-3.5', isValidating && 'animate-spin')} aria-hidden="true" />
                Refresh
            </Button>
        </div>
        <Card className="overflow-hidden">
        {isLoading? (
            <ul className="divide-y divide-line" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((row) => (
                    <li key={row} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                        <Skeleton className="h-5 w-6" />
                        <Skeleton className="size-9 shrink-0 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-36" />
                          <Skeleton className="h-3 w-20" />
                        </div>
                        <Skeleton className="h-5 w-14" />
                    </li>
                ))}
            </ul>
        ): error ? (
            <div className="p-4">
                <ErrorPanel title="Could not load the leaderboard" message={errorMessage(error)} onRetry={() => void mutate()} />
            </div>
        ): entries.length === 0? (
            <div className="p-4">
                <EmptyState icon={Trophy} title="No points on the board yet" description={match.status === 'live'? 'Nobody has banked points in this match. Be first: call the next over and your points land when it settles.': match.status === 'upcoming'? 'The prediction window opens at the first ball. The leaderboard starts filling as overs settle.': 'No predictions were settled for this match.'} action={emptyAction} />
            </div>
        ): (
            <ol className="divide-y divide-line">
                {entries.map((entry) => (
                    <li key={entry.userId} className={cn('flex items-center gap-3 px-4 py-3 sm:px-5', entry.isCurrentUser && 'bg-jade/8')}>
                        <span className={cn('font-display font-numeric w-7 shrink-0 text-xl leading-none font-extrabold', rankTone(entry.rank))}>
                            {String(entry.rank).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true" className={cn('font-display flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-sm font-bold', entry.isCurrentUser? 'bg-orchid/30 text-foreground': avatarTone(entry.name))}>
                            {initials(entry.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium text-foreground">
                                    {entry.name}
                                </span>
                                {entry.isCurrentUser? <Badge tone="jade">You</Badge>: null}
                            </span>
                            <span className="mt-0.5 block text-xs text-subtle">
                                {entry.correct} correct call{entry.correct === 1? '' :'s'}
                            </span>
                        </span>
                        <span className="font-display font-numeric shrink-0 text-right text-xl leading-none font-extrabold text-foreground">
                            {formatPoints(entry.points)}
                            <span className="ml-1 text-[10px] font-semibold tracking-[0.12em] text-subtle uppercase">
                                pts
                            </span>
                        </span>
                    </li>
                ))}
            </ol>
        )}
        </Card>
        {!isLoading && !error && entries.length > 0 && user && !hasCurrentUser? (
            <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                    <p className="text-sm font-medium text-foreground">You are not on this board yet</p>
                    <p className="mt-0.5 text-sm text-muted">
                        {match.status === 'live'? 'Make a correct call on an upcoming over to enter the rankings.': 'Points start with the next live match you predict.'}
                    </p>
                </div>
                {match.status === 'live'? (
                    <Link href={predictHref} className={buttonClasses({ variant: 'outline', size: 'sm' })}>
                        Make a prediction
                    </Link>
                ): null}
            </Card>
        ): null}
        {!isLoading && !error && entries.length > 0 && !user && match.status === 'live'? (
            <p className="mt-4 text-sm text-muted">
                <Link href={`/login?next=${encodeURIComponent(boardHref)}`} className="font-medium text-orchid-soft underline-offset-4 transition-colors hover:text-foreground hover:underline">
                    Sign in
                </Link>{' '}
                to see your own position highlighted on the board.
            </p>
        ): null}
    </div>
    )
}