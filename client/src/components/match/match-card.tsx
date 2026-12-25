import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { Match } from '@/lib/api/types'
import { formatFixtureTime } from '@/lib/format'
import { inningsForTeam, scoreText } from '@/lib/match'
import { Badge } from '@/components/ui/badge'
import { LivePill, TeamMonogram } from './bits'

export function MatchCard({ match }: { match: Match }){
    const isUpcoming = match.status === 'upcoming'

    return (
    <Link href={`/matches/${match.id}`} className="group flex h-full flex-col rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface-raised">
        <div className="flex items-center justify-between gap-2">
            <p className="font-display text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
                {[match.matchNumber, match.format].filter(Boolean).join(' · ') || 'Match'}
            </p>
            {match.status === 'live' ? (
                <LivePill />
            ): isUpcoming ? (
                <Badge tone="violet">
                    {formatFixtureTime(match.startTime)}
                </Badge>
            ): (
                <Badge tone="outline">Final</Badge>
            )}
        </div>
        <div className="mt-3.5 space-y-2.5">
            {match.teams.map((team) => {
                const innings = inningsForTeam(match, team.id)
                return (
                <div key={team.id} className="flex items-center gap-2.5">
                    <TeamMonogram team={team} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {team.name}
                    </span>
                    {innings? (
                        <span className="font-display font-numeric text-lg leading-none font-bold text-foreground">
                            {scoreText(innings)}
                        </span>
                    ): null}
                </div>
                )
            })}
        </div>
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span className="truncate">
                {isUpcoming? match.venue && match.city? `${match.venue}, ${match.city}`: match.statusText: match.resultText ?? match.statusText}
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-subtle transition-colors group-hover:text-orchid-soft" aria-hidden="true"/>
        </div>
    </Link>
    )
}